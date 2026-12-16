"""AI LENS 대화 화면 전용 응답 — 근거 기사와 함께 답하고, 근거가 없으면 답을 지어내지 않는다.

새 대화 화면은 본문·근거 카드·후속 칩·근거 부족 안내를 구조화해서 받는다. 검색은 `articles_repo.search_articles`
(PostgreSQL ILIKE 키워드 검색, 같은 서버라 HTTP 없이 직접 조회 — 의미 검색은 Phase 1 본격)를 쓰고, 모델 호출은
`lens_bedrock` 의 application inference profile(`lens-chat-haiku-5-5`)을 경유한다.

원칙: 근거 기사가 0건이면 모델을 부르지 않고 '근거 부족' 응답을 반환한다(비용 0, 환각 0).
"""
import json
import logging
import re
from typing import Any, Dict, List, Optional

import lens_bedrock
from fact_gate import numbers_supported

logger = logging.getLogger(__name__)

_SNIPPET_CHARS = 280

DEFAULT_CHIPS = [
    {"label": "오늘 중요한 것 2가지", "next": "important"},
    {"label": "다른 질문하기", "next": "intro"},
]

NUMBER_UNVERIFIED_NOTICE = "수치 확인 필요 · 답변의 일부 수치를 근거 기사에서 찾지 못했어요. 기사 원문을 확인해 주세요."
NO_EVIDENCE_NOTICE = "근거 부족 · 이 질문을 직접 다룬 최근 기사를 찾지 못했어요. 키워드를 바꿔 다시 물어봐 주세요."

_SYSTEM = (
    "당신은 서울경제 기사로만 답하는 뉴스 도우미입니다.\n"
    "- 아래 [근거 기사]에 있는 내용만 사용합니다. 기사에 없는 수치·사실·전망은 쓰지 않습니다.\n"
    "- 답변은 한국어 해요체 3~5문장으로 씁니다.\n"
    "- 근거 기사를 '기사 3번'처럼 번호로 부르지 않습니다. '기사에 따르면'처럼 자연스럽게 씁니다. 번호는 used 에만 씁니다.\n"
    "- 반드시 JSON 한 개만 출력합니다: {\"text\": \"답변\", \"used\": [사용한 근거 번호들]}\n"
    "- 근거로 답할 수 없으면 text 에 그 사실을 쓰고 used 는 빈 배열로 둡니다."
)


KOREAN_STOPWORDS = {
    '은', '는', '이', '가', '을', '를', '에', '의', '로', '으로',
    '와', '과', '도', '만', '부터', '까지', '에서', '한', '된', '하는',
    '있는', '없는', '대한', '위한', '통한', '그', '저', '것', '해줘',
    '수', '등', '및', '또', '더', '좀', '뭐', '어떤', '오늘', '최근',
    '알려줘', '설명해줘', '분석해줘', '추천해줘', '어때', '뭐야',
}
_MAX_KEYWORDS = 3


def extract_keywords(message: str) -> List[str]:
    return [w for w in message.split() if len(w) >= 2 and w not in KOREAN_STOPWORDS][:_MAX_KEYWORDS]


def make_snippet(body: str, keywords: List[str]) -> str:
    """본문에서 키워드가 처음 나오는 대목을 잘라 근거 요지로 쓴다. 키워드가 없으면 첫머리."""
    text = re.sub(r"\s+", " ", body or "").strip()
    hit = min((i for i in (text.find(k) for k in keywords) if i >= 0), default=-1)
    start = max(0, hit - 60) if hit >= 0 else 0
    return text[start:start + _SNIPPET_CHARS]


def _search(keyword: str) -> List[Dict[str, Any]]:
    import articles_repo  # 늦게 불러온다 — 불러오는 순간 DB 풀을 만들기 때문에 단위 테스트에서는 이 함수를 대체한다
    return articles_repo.search_articles(None, keyword, days=7, limit=10)


def retrieve_evidence(message: str, limit: int = 4) -> List[Dict[str, Any]]:
    """질문 키워드와 맞는 최근 7일 기사를 찾아 근거 후보로 돌려준다. 여러 키워드에 걸린 기사를 먼저 둔다."""
    keywords = extract_keywords(message)
    if not keywords:
        return []
    hits: Dict[str, Dict[str, Any]] = {}
    for kw in keywords:
        try:
            rows = _search(kw)
        except Exception as e:  # 한 키워드 실패가 전체를 막지 않게 한다
            logger.warning("[lens-chat] search_articles 실패 %s: %s", kw, e)
            continue
        for a in rows:
            entry = hits.setdefault(a["news_id"], {"article": a, "score": 0})
            entry["score"] += 1
    ranked = sorted(hits.values(), key=lambda h: (h["score"], h["article"].get("published_at") or ""), reverse=True)
    return [to_evidence(h["article"], keywords) for h in ranked[:limit]]


def to_evidence(article: Dict[str, Any], keywords: Optional[List[str]] = None) -> Dict[str, Any]:
    published = str(article.get("published_at") or "")
    date = f"{published[5:7]}.{published[8:10]}" if len(published) >= 10 else ""
    return {
        "title": article.get("title_ko", ""),
        "date": date,
        "note": make_snippet(article.get("content_ko") or "", keywords or []),
        "link": article.get("original_link") or article.get("url") or "",
    }


def build_prompt(message: str, evidence: List[Dict[str, Any]]) -> str:
    lines = [f"{i + 1}. {e['title']} ({e['date']}) — {e['note']}" for i, e in enumerate(evidence)]
    return "[근거 기사]\n" + "\n".join(lines) + f"\n\n[질문]\n{message}"


def parse_model_json(raw: str) -> Dict[str, Any]:
    """모델 출력에서 JSON 을 꺼낸다. 형식이 깨지면 원문을 본문으로 쓰고 근거는 비운다."""
    match = re.search(r"\{.*\}", raw, re.S)
    if match:
        try:
            data = json.loads(match.group(0))
            if isinstance(data, dict) and isinstance(data.get('text'), str):
                used = [n for n in data.get('used', []) if isinstance(n, int)]
                return {"text": data['text'].strip(), "used": used}
        except json.JSONDecodeError:
            pass
    return {"text": raw.strip(), "used": []}


def build_reply(parsed: Dict[str, Any], evidence: List[Dict[str, Any]]) -> Dict[str, Any]:
    """모델이 쓴 근거 번호만 카드로 싣는다. 번호가 없거나 범위 밖이면 근거 없음으로 취급한다."""
    cards = [evidence[n - 1] for n in dict.fromkeys(parsed["used"]) if 1 <= n <= len(evidence)]
    reply: Dict[str, Any] = {"text": parsed["text"], "evidence": cards, "chips": DEFAULT_CHIPS}
    if not cards:
        reply["notice"] = NO_EVIDENCE_NOTICE
    elif not numbers_supported(parsed["text"], cards):
        reply["notice"] = NUMBER_UNVERIFIED_NOTICE
    return reply


def _call_model(prompt: str, history: Optional[List[Dict[str, str]]]) -> str:
    messages = [m for m in (history or []) if m.get("role") in ("user", "assistant") and m.get("content")][-6:]
    messages.append({"role": "user", "content": prompt})
    return lens_bedrock.invoke(lens_bedrock.CHAT_MODEL_ID, _SYSTEM, messages, 800)


def generate_lens_reply(message: str, history: Optional[List[Dict[str, str]]] = None) -> Dict[str, Any]:
    evidence = retrieve_evidence(message)
    if not evidence:
        return {"text": "확인된 보도 범위 안에서는 답하기 어려워요.", "evidence": [], "notice": NO_EVIDENCE_NOTICE, "chips": DEFAULT_CHIPS}
    return build_reply(parse_model_json(_call_model(build_prompt(message, evidence), history)), evidence)
