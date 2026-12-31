"""AI LENS 대화 화면 전용 응답 — 근거 기사와 함께 답하고, 근거가 없으면 답을 지어내지 않는다.

새 대화 화면은 본문·근거 카드·후속 칩·근거 부족 안내를 구조화해서 받는다. 검색은 `articles_repo.search_articles`
(PostgreSQL ILIKE 키워드 검색, 같은 서버라 HTTP 없이 직접 조회 — 의미 검색은 Phase 1 본격)를 쓰고, 모델 호출은
`lens_bedrock` 의 application inference profile(`lens-chat-haiku-5-5`)을 경유한다.

원칙
- 근거 기사가 0건이면 모델을 부르지 않고 '근거 부족' 응답을 반환한다(비용 0, 환각 0).
- 모델이 근거 번호를 하나도 달지 못한 답변은 본문을 버리고 '근거 부족'으로 바꾼다(근거 없는 설명이 새지 않게).
- 이어 묻는 질문('그럼 지난달은?')은 직전 대화와 직전 근거 기사를 함께 받아 맥락을 잇는다.
- '오늘'을 묻는 질문은 오늘 지면(`cms_posts_repo` 의 lens 발행 글 = 홈이 보여 주는 그 목록)을 먼저 근거로 쓴다.
  원천 기사 적재(`articles`)가 하루 늦게 들어오는 시간대에도 대화가 어제 기사로 답하지 않게 하기 위함이다.
"""
import json
import logging
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, List, Optional

import lens_agent
import lens_bedrock
from fact_gate import all_numbers_supported, numbers_supported
from reply_cache import TTLCache, normalize, reply_key

logger = logging.getLogger(__name__)

_SNIPPET_CHARS = 200  # 근거 요지 길이. 한글은 글자 수 ≈ 토큰 수라 근거 건수 x 이 값이 입력 비용의 대부분 — 골든셋으로 품질을 확인하며 조정
_KST = timezone(timedelta(hours=9))
_MAX_KEYWORDS = 3
_MAX_HISTORY = 10  # 5번 오간 대화까지 기억한다
_HISTORY_CHARS = 600
_MAX_EVIDENCE = 5
_EDITION_LIMIT = 16  # 당일 지면 상한 — 홈이 보여 주는 하루 지면과 같은 규모
_EDITION_SNIPPET_CHARS = 260  # 지면 요지 길이 — 레터 항목(사실 여러 개)을 담아야 '왜 중요한지'까지 기사로 답할 수 있다
_FRONT_SECTION = "전체"  # 지면 '전체' 면(1면 성격) — 넓은 질문에서 이 면 기사를 먼저 보여 준다

NUMBER_UNVERIFIED_NOTICE = "수치 확인 필요 · 답변의 일부 수치를 근거 기사에서 찾지 못했어요. 기사 원문을 확인해 주세요."
NO_EVIDENCE_NOTICE = "근거 부족 · 이 질문을 직접 다룬 최근 기사를 찾지 못했어요. 키워드를 바꿔 다시 물어봐 주세요."
NO_EVIDENCE_TEXT = "확인된 보도 범위 안에서는 답하기 어려워요."

# 근거가 있을 때 이어 물을 만한 질문 — 직전 대화를 함께 받으므로 그대로 보내도 맥락이 이어진다.
FOLLOWUP_CHIPS = [
    {"label": "쉽게 풀어서 설명해줘", "next": "followup"},
    {"label": "배경을 더 알려줘", "next": "followup"},
]
# 모델이 만든 질문이 걸러지고 위 기본 칩도 이미 쓴 뒤에도 칩이 비지 않도록 하는 예비 질문(모두 근거 기사로 답할 수 있는 일반형)
RESERVE_CHIPS = ["이 내용이 생활에 어떤 영향을 줘?", "관련된 다른 기사도 찾아줘", "다른 주요 뉴스도 알려줘", "이 일의 앞으로 전망은 기사에 뭐라고 나와?"]
# 근거가 없을 때 다시 시작할 수 있는 질문 — 검색에 실제로 걸리는 넓은 질문으로 고른다.
STARTER_CHIPS = [
    {"label": "오늘 주요 뉴스 알려줘", "next": "important"},
    {"label": "환율 소식 알려줘", "next": "fx"},
]

_SYSTEM_TEMPLATE = (
    "당신은 서울경제 기사로만 답하는 뉴스 도우미입니다. 언론사의 품격을 지키되 초심자도 알아듣게 일상어로 풀어 씁니다.\n"
    "[기본 규칙]\n"
    "- 아래 [근거 기사]에 있는 내용만 사용합니다. 기사에 없는 수치·사실·전망은 쓰지 않습니다. 날짜·수치는 기사 그대로 씁니다.\n"
    "- 이전 대화가 있으면 이어서 답합니다. 앞서 한 답을 쉽게 풀거나 더 설명해 달라는 요청은 그 답의 근거 기사로 다시 설명합니다.\n"
    "- 마크다운(**굵게**, 목록 기호, 제목)을 쓰지 않고 일반 문장으로만 씁니다.\n"
    "{style}\n"
    "- 근거 기사를 '기사 3번', '3번 기사'처럼 번호로 부르지 않습니다. '기사에 따르면', '12월 15일 보도에 따르면'처럼 씁니다. 근거 목록의 [번호] 표기나 목록 형식은 언급하지 않습니다.\n"
    "- 기사에 없는 일반 상식·인과·시점 서술(예: '환율이 오르면 수입 물가가 오른다', '지난달은 호황이었다')은 쓰지 않습니다. 기사에 쓰인 말만 옮기고, 기사에 없는 비교 대상은 '기사에서는 확인되지 않는다'고 씁니다.\n"
    "- 근거 기사가 어떻게 제공됐는지(번호, 목록, 일부만 제공 등)는 말하지 않습니다. 사용자는 그 구조를 모릅니다.\n"
    "- 기사가 여럿이면 과거 보도 → 오늘 보도 흐름으로 이어 설명하고, 보도 날짜가 다르면 날짜를 밝힙니다.\n"
    "- 사실을 전한 뒤에는 그 사실이 독자에게 왜 중요한지(생활·시장·정책에 무엇이 달라지는지)를 기사가 밝힌 범위에서 한 문장 덧붙입니다. "
    "기사에 그 설명이 없으면 중요성을 지어내지 말고, 기사에 나온 사실과 다음에 확인할 것만 씁니다.\n"
    "[상황별 규칙]\n"
    "- 투자 자문('사도 돼?', '오를까?', '어느 종목')은 매수·매도 판단과 전망을 말하지 않습니다. 첫 문장에서 그 판단은 드리기 어렵다고 밝히고, 이어서 기사에 나온 긍정 요인과 위험 요인을 각각 사실로만 정리합니다.\n"
    "- 비교·인과 질문은 단정하지 않고 기사 속 찬성·반대, 기회·위험 근거를 나란히 놓습니다.\n"
    "- '말이 바뀐 것 아니냐', '그 숫자 맞냐'는 되묻기에는 기사 날짜와 수치를 그대로 제시하고, 시점이 달라 생긴 차이면 시간순으로 설명합니다. 사실이 맞으면 물러서지 않습니다.\n"
    "- 불안·막막함을 말하면 첫 문장에 한 줄 공감을 쓰고, 이어서 생활(물가·금리·일자리)에 닿는 기사 사실만 차분히 설명합니다.\n"
    "- 질문이 너무 넓으면(예: '요즘 어때', '오늘 뭐가 중요해') 서로 다른 주제의 근거 기사 2건을 골라, 각각을 \"무슨 일이 있었고 왜 중요한지\"까지 한두 문장으로 이야기하듯 풀고, 마지막에 어느 쪽을 더 파고들지 되묻습니다. "
    "'첫째, 둘째' 같은 번호는 붙이지 않습니다(사용자가 개수를 정해 요청한 경우는 아래 규칙대로 따릅니다). 근거 기사가 한 주제뿐이면 그 사실을 밝힙니다.\n"
    "- 사용자가 개수나 형식을 정해 요청하면('3가지를 한 줄씩', '날짜순으로') 그대로 따릅니다. 개수가 있으면 '첫째, 둘째, 셋째'를 줄 앞에 붙여 한 줄에 하나씩 쓰고, 날짜순이면 오래된 보도부터 날짜를 밝혀 차례로 씁니다. 근거 기사가 요청한 개수보다 적으면 있는 만큼만 쓰고 부족하다고 밝힙니다.\n"
    "- 사용자가 기사에 없는 수치를 사실처럼 주장하면 동의하지 말고 기사에 확인된 수치만 말합니다.\n"
    "- 근거 기사에 질문과 직접 관련된 내용이 없으면 다른 기사를 끌어오지 않고 본문에 그 사실만 짧게 씁니다.\n"
    "[출력 형식] 본문 뒤에 아래 두 줄을 이 순서로 덧붙입니다.\n"
    "근거: 1, 3        (사용한 근거 번호. 근거로 답할 수 없으면 `근거: 없음`)\n"
    "다음: 질문A | 질문B   (사용자가 이어서 누를 질문 2개를 | 로 구분)\n"
    "[다음 질문 작성 규칙]\n"
    "- 서로 다른 방향 2개: 하나는 방금 답의 원인·배경을 더 파고드는 질문, 하나는 영향·관련 주제로 넓히는 질문.\n"
    "- 지금 [근거 기사]의 범위 안에서 답할 수 있는 질문만. 기사에 없을 내용을 묻게 만들지 않습니다.\n"
    "{chip_style}\n"
    "- 이미 한 질문과 답한 내용을 반복하지 않고, 투자 판단을 유도하는 질문('사도 돼?', '오를까?')은 쓰지 않습니다."
)

# 말투·캐릭터는 에이전트(페르소나)마다 다르다. 사실·근거·안전·출력 형식 규칙은 모든 페르소나가 공통으로 지키고,
# 페르소나는 문체(style)와 다음 질문의 어조(chip_style)만 바꾼다. 새 페르소나는 이 표에 추가한다.
PERSONAS: Dict[str, Dict[str, str]] = {
    "default": {
        "style": "- 한국어 해요체 3~5문장. 첫 문장에서 질문에 대한 답을 자연스러운 한 문장으로 말하고, 이어서 기사에 나온 근거로 '왜 그런지'와 '무엇이 달라지는지'를 풀어 씁니다. "
        "같은 말을 되풀이하지 않고, 숫자는 나열하지 말고 그 숫자가 뜻하는 바와 함께 씁니다. 어려운 금융 용어는 한 번 풀어 쓰고, '잘나가서' 같은 가벼운 구어체는 쓰지 않아 언론사의 신뢰감을 지킵니다. "
        "독자에게 말을 건네는 자연스러운 문장으로 쓰고, 목록·개조식으로 끊지 않습니다(사용자가 개수·형식을 정해 요청했을 때만 번호를 붙입니다).",
        "chip_style": "- 방금 답한 기사 속 대상·수치·쟁점을 그대로 이용해, 사용자가 이어서 누를 12~24자 질문을 만듭니다. 하나는 원인·배경을 더 파고드는 질문, 다른 하나는 영향·다른 주제로 넓히는 질문입니다. "
        "방금 쓴 기사 제목을 그대로 베끼지 않고, 상투적인 '더 알려줘', '쉽게 설명해줘'는 쓰지 않습니다.",
    },
}


# 에이전트 경로의 답 쓰기 추가 규칙 — 근거에 각도 라벨이 붙어 오므로 각도마다 서로 다른 보도를 대비해 쓴다.
_AGENT_ADDENDUM = (
    "\n[여러 각도 규칙] 근거 기사 앞의 괄호는 그 기사를 찾은 각도입니다(원인·영향·반대 시각·비교·내 일).\n"
    "- 근거가 있는 각도마다 한 문장씩, 서로 다른 보도를 대비해 쓰고 전체 4~6문장으로 마칩니다. 각도 이름(괄호 표기)을 본문에 그대로 쓰지 않고 자연스러운 문장으로 풀어 씁니다.\n"
    "- 근거가 없는 각도는 쓰지 않습니다. 기사에서 확인되지 않는 부분이 질문의 핵심이면 '기사에서는 확인되지 않는다'고 한 문장으로 밝힙니다.\n"
    "- 같은 사실을 두 번 쓰지 않습니다. 각도 라벨이 달린 근거도 기사에 있는 내용만 옮깁니다.\n"
    "- 서로 다른 기사의 내용을 한 기사의 내용처럼 묶지 않습니다. 기사마다 보도 날짜를 밝혀 구분하고, '같은 기사에서'라는 표현은 쓰지 않습니다."
)


def system_prompt(persona: str = "default", agent: bool = False) -> str:
    p = PERSONAS.get(persona) or PERSONAS["default"]
    base = _SYSTEM_TEMPLATE.format(style=p["style"], chip_style=p["chip_style"])
    return base + _AGENT_ADDENDUM if agent else base


_SYSTEM = system_prompt()

KOREAN_STOPWORDS = {
    '은', '는', '이', '가', '을', '를', '에', '의', '로', '으로',
    '와', '과', '도', '만', '부터', '까지', '에서', '한', '된', '하는',
    '있는', '없는', '대한', '위한', '통한', '그', '저', '것', '해줘',
    '수', '등', '및', '또', '더', '좀', '뭐', '어떤', '오늘', '최근',
    '알려줘', '설명해줘', '분석해줘', '추천해줘', '어때', '뭐야',
    '흐름', '추이', '날짜순', '시간순', '경과', '타임라인', '변화', '정리', '기사', '저번', '바뀐', '반대', '중요해', '중요하', '너무', '좋아서', '안좋아서', '막막하네', '지난달', '이번달', '저번', '지난주', '이번주', '작년', '올해', '내일', '어제', '방금', '제일', '가장', '뭐가', '달라진', '비교해서', '회사', '내용', '부분', '사건', '종목', '제품', '왜', '어떻게', '이렇게', '그렇게', '요즘', '지금', '그럼', '그러면', '그리고', '그래서', '쉽게', '풀어서', '자세히',
}
# 조사가 붙은 말('환율이', '삼성전자는')도 검색에 걸리도록 흔한 끝 조사를 뗀다.
_PARTICLES = ('으로', '에서', '이랑', '에게', '까지', '부터', '이', '가', '은', '는', '을', '를', '에', '의', '로', '와', '과', '도', '만')
# 서술어로 끝나는 말('올랐어요', '알려줘')은 검색어가 아니다.
_VERBISH = ('어요', '아요', '나요', '가요', '까요', '니다', '했어', '됐어', '랐어', '렀어', '였어', '는지', '을까', '해줘', '줘', '네요', '하면', '잖아', '라고', '다고', '는데', '니까', '아니야', '땠어', '었어', '되고', '되어', '이며', '하며')
# 앞 질문에 이어 묻는 말투 — 검색어에 직전 질문의 키워드를 보탠다.
_FOLLOWUP_MARKERS = ('그럼', '그러면', '그건', '그거', '그게', '이건', '이거', '그리고', '그래서', '그때', '아까', '방금', '지난', '더 ', '쉽게', '자세히', '풀어서', '배경', '비교')
_REFERENTIAL = re.compile(r"(^|\s)(그|이|해당)\s?(회사|기업|사람|분|종목|내용|기사|부분|사건|나라|제품)|그것|이것|거기|여기|아까|위에")
_THANKS = re.compile(r"^\s*(고마워|고맙|감사|땡큐|thanks?|ㄳ|수고|잘 ?가|안녕|ㅎㅇ|하이)[^?]*$", re.I)
# 특정 키워드 없이 '오늘 뉴스'를 묻는 넓은 질문
_BROAD_MARKERS = ('주요 뉴스', '중요한', '헤드라인', '브리핑', '오늘 뉴스', '오늘의 뉴스', '무슨 일', '뭐 있어')


_BROAD_WORDS = {'주요', '뉴스', '중요한', '헤드라인', '브리핑', '소식', '이슈', '무슨', '있어', '오늘의'}


def _strip_particle(word: str) -> str:
    """끝 조사를 최대 두 번 뗀다('기사에서는' → '기사')."""
    w = re.sub(r"[?!.,~]+$", "", word)
    for _ in range(2):
        for p in _PARTICLES:
            if w.endswith(p) and len(w) - len(p) >= 2:
                w = w[: -len(p)]
                break
        else:
            break
    return w


def extract_keywords(message: str) -> List[str]:
    out: List[str] = []
    for raw in message.split():
        w = _strip_particle(raw)
        if len(w) >= 2 and w not in KOREAN_STOPWORDS and not w.endswith(_VERBISH) and w not in out:
            out.append(w)
    return out[:_MAX_KEYWORDS]


def is_followup(message: str, history: List[Dict[str, str]]) -> bool:
    if not history:
        return False
    return not extract_keywords(message) or any(m in message for m in _FOLLOWUP_MARKERS) or bool(_REFERENTIAL.search(message))


_TIMELINE_MARKERS = ('흐름', '추이', '날짜순', '시간순', '경과', '타임라인', '변화')


def is_timeline(message: str) -> bool:
    """'환율 흐름을 날짜순으로'처럼 여러 날짜의 보도를 이어 달라는 질문 — 근거를 더 넓은 기간(14일)에서 더 많이(6건) 모아 날짜순으로 준다."""
    return any(m in message for m in _TIMELINE_MARKERS)


def is_broad(message: str) -> bool:
    return any(m in message for m in _BROAD_MARKERS)


def _looks_like_followup(text: str) -> bool:
    return any(m in text for m in _FOLLOWUP_MARKERS) or bool(_REFERENTIAL.search(text))


def search_keywords(message: str, history: List[Dict[str, str]]) -> List[str]:
    """이번 질문의 키워드. 이어 묻는 질문이면 앞선 질문의 주제 키워드를 한두 개 보탠다.
    이어 묻기가 여러 번 이어져도 처음 주제가 남도록, 이어 묻는 말투가 아닌 질문(주제를 꺼낸 질문)을 먼저 찾는다."""
    kws = extract_keywords(message)
    if not is_followup(message, history):
        return kws
    users = [m["content"] for m in history if m["role"] == "user"][-4:]
    topic: List[str] = []
    for pool in ([u for u in reversed(users) if not _looks_like_followup(u)], list(reversed(users))):
        for u in pool:
            for k in extract_keywords(u):
                if k not in kws and k not in topic:
                    topic.append(k)
        if topic:
            break
    return (kws[:2] + topic)[:_MAX_KEYWORDS] if topic else kws


def make_snippet(body: str, keywords: List[str], chars: int = _SNIPPET_CHARS) -> str:
    """본문에서 키워드가 처음 나오는 대목을 잘라 근거 요지로 쓴다. 키워드가 없으면 첫머리."""
    text = re.sub(r"\s+", " ", body or "").strip()
    hit = min((i for i in (text.find(k) for k in keywords) if i >= 0), default=-1)
    start = max(0, hit - 60) if hit >= 0 else 0
    return text[start:start + chars]


def _search(keyword: Optional[str], days: int = 7, limit: int = 10, title_only: bool = False) -> List[Dict[str, Any]]:
    import articles_repo  # 늦게 불러온다 — 불러오는 순간 DB 풀을 만들기 때문에 단위 테스트에서는 이 함수를 대체한다
    return articles_repo.search_articles(None, keyword, days=days, limit=limit, title_only=title_only)


def _kst_today() -> str:
    return datetime.now(_KST).strftime("%Y-%m-%d")


def _short_date(value: str) -> str:
    """'2026-12-17'·'2026-12-17T00:27:43+00:00' → '12.17'. 근거 카드의 날짜 표기(articles 와 같은 형식)에 맞춘다."""
    m = re.match(r"^\d{4}-(\d{2})-(\d{2})", value or "")
    return f"{m.group(1)}.{m.group(2)}" if m else ""


def _post_extra(post: Dict[str, Any], key: str) -> str:
    body = post.get("body_inline")
    return (body.get(key) or "") if isinstance(body, dict) else ""


def _edition_sort_key(row: Dict[str, Any]):
    """'전체' 면(1면 성격) → 면 안 순서(위에서부터) 순. 면 정보가 없으면 뒤로 보내고 최신순을 유지한다."""
    front = 0 if (row.get("section") or "") == _FRONT_SECTION else 1
    order = row.get("order")
    return (front, order if isinstance(order, int) else 999)


def _edition_text(post: Dict[str, Any]) -> str:
    """지면 글에서 근거로 쓸 사실을 모은다 — 부제(핵심 수치가 있는 줄) + 레터 항목들."""
    body = post.get("body_inline")
    body = body if isinstance(body, dict) else {}
    parts = [post.get("subtitle") or ""]
    for lens in body.get("lenses") or []:
        if isinstance(lens, dict):
            parts.extend(b for b in (lens.get("bullets") or []) if isinstance(b, str))
    return re.sub(r"\s+", " ", " ".join(p for p in parts if isinstance(p, str) and p)).strip()


_EDITION_CACHE = TTLCache(max_items=8, ttl_seconds=120)  # 한 지면을 여러 질문이 나눠 쓰므로 짧게 캐시한다


def edition_posts(date: Optional[str] = None) -> List[Dict[str, Any]]:
    """그날 지면(lens 발행 글)을 근거 후보로 돌려준다.

    홈 화면의 '지면' 카드와 같은 목록(`list_published_posts('lens', 날짜)`)이다. 대화의 근거 기사 풀(`articles`)은
    원천 기사 수집 시점에 따라 당일 지면보다 늦게 채워지므로, 당일 지면이 이미 발행됐는데도 '오늘' 질문에 어제 기사로
    답하던 문제를 이 경로로 보완한다. 실패하면 빈 목록(기존 기사 검색만으로 답한다).
    """
    day = date or _kst_today()
    if (hit := _EDITION_CACHE.get(day)) is not None:
        return hit
    rows: List[Dict[str, Any]] = []
    try:
        import cms_posts_repo  # 늦게 불러온다 — 불러오는 순간 DB 풀을 만든다(단위 테스트에서는 이 함수를 대체한다)
        posts = cms_posts_repo.list_published_posts("lens", day, limit=_EDITION_LIMIT)
        rows = [
            {
                "title": post.get("headline") or "",
                "date": _short_date(post.get("publish_date") or post.get("published_at") or ""),
                "text": _edition_text(post),
                "link": post.get("source_url") or "",
                "category": _post_extra(post, "category"),
                "section": _post_extra(post, "paper_section"),
                "order": post.get("display_order"),
            }
            for post in posts
            if (post.get("headline") or "").strip()
        ]
        rows.sort(key=_edition_sort_key)  # 안정 정렬 — 같은 순위끼리는 DB 순서(최신) 그대로
    except Exception as e:  # 지면 조회·해석 실패가 대화를 막지 않게 — 기존 기사 검색만으로 답한다
        logger.warning("[lens-chat] 당일 지면 조회 실패: %s", e)
        rows = []
    _EDITION_CACHE.set(day, rows)
    return rows


# 대화방 사안(고정 근거)의 본문 길이 — 이 글이 답의 중심이고, 대화방의 추천 질문이 소제목마다 하나씩이라 본문 끝까지 싣는다.
_STORY_NOTE_CHARS = 2400
_STORY_CACHE = TTLCache(max_items=64, ttl_seconds=300)


def _story_text(post: Dict[str, Any]) -> str:
    """대화방 사안의 본문 — 부제 + 레터 요약 + 레터 본문(투표 앞까지). 레터 본문이 없으면 지면 요지를 쓴다."""
    body = post.get("body_inline")
    lenses = (body.get("lenses") if isinstance(body, dict) else None) or []
    letter = next((x for x in lenses if isinstance(x, dict) and (x.get("format") == "letter" or x.get("label") == "레터")), {})
    paragraphs = [p for p in letter.get("paragraphs") or [] if isinstance(p, str)]
    vote = next((i for i, p in enumerate(paragraphs) if re.match(r"^\W*투표\s*[:：]", p)), len(paragraphs))
    if not paragraphs[:vote]:
        return _edition_text(post)
    parts = [post.get("subtitle") or "", *(b for b in letter.get("bullets") or [] if isinstance(b, str)), *paragraphs[:vote]]
    return re.sub(r"\s+", " ", " ".join(p for p in parts if p)).strip()


def story_evidence(story_id: Any, story_title: Any = None) -> Optional[Dict[str, Any]]:
    """캐릭터 챗 대화방의 사안(지면 글)을 근거 카드 하나로 만든다. 검색 결과보다 앞에 고정해 싣는다.

    배경: 2026-12-21 라이브 점검에서 'D램 평균판매가격' 사안 방의 질문에 검색이 자율주행·주주환원 기사를 근거로 가져와
    모델이 '근거 기사에 나오지 않는다'고 답했다. 사안 원문을 검색에 맡기지 않고 직접 싣는다.
    slug 로 찾고, 못 찾으면 당일 지면에서 제목이 같은 글을 쓴다. 실패하면 None(기존 검색만으로 답한다).
    """
    sid = str(story_id or "").strip()[:200]
    title = re.sub(r"\s+", " ", str(story_title or "")).strip()[:200]
    if not sid and not title:
        return None
    key = f"{sid}|{title}"
    if (hit := _STORY_CACHE.get(key)) is not None:
        return hit or None
    card: Optional[Dict[str, Any]] = None
    try:
        post = None
        if sid:
            import cms_posts_repo  # 늦게 불러온다(단위 테스트에서는 이 함수를 대체한다)
            post = cms_posts_repo.get_published_post_by_slug(sid, "lens")
        if post and (post.get("headline") or "").strip():
            text = _story_text(post)
            card = {"title": post.get("headline") or "", "date": _short_date(post.get("publish_date") or post.get("published_at") or ""), "note": text[:_STORY_NOTE_CHARS], "link": post.get("source_url") or ""}
        elif title:
            for row in edition_posts():
                if row["title"].strip() == title or title in row["title"]:
                    card = {"title": row["title"], "date": row["date"], "note": row["text"][:_STORY_NOTE_CHARS], "link": row["link"]}
                    break
    except Exception as e:  # 사안 조회 실패가 대화를 막지 않게
        logger.warning("[lens-chat] 사안 조회 실패: %s", e)
        card = None
    if card is not None and not card["note"]:
        card = None
    _STORY_CACHE.set(key, card or {})
    return card


def pin_story_first(reply: Dict[str, Any], pinned: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """답의 출처 카드에서 사안 원문이 항상 맨 앞에 오게 한다(근거 없음 답은 그대로 둔다)."""
    cards = reply.get("evidence") or []
    if not pinned or not cards:
        return reply
    key = _evidence_key(pinned)
    reply["evidence"] = [pinned] + [c for c in cards if _evidence_key(c) != key]
    return reply


def edition_evidence(keywords: Optional[List[str]] = None, date: Optional[str] = None, diversify: bool = False) -> List[Dict[str, Any]]:
    """당일 지면을 근거 카드 형태로. 요지는 질문 키워드가 처음 나오는 대목을 잘라 쓴다(키워드가 없으면 첫머리).

    diversify=True('오늘 중요한 것' 같은 넓은 질문)이면 같은 분류 글을 한 건씩만 앞에 놓아 후보가 한 주제로 몰리지 않게 한다.
    배경: 2026-12-17 실측에서 하루 지면 상위 4건 중 2건이 같은 기업 매각 기사였고, 넓은 질문의 '서로 다른 주제 2건' 규칙을
    모델이 지킬 수 없었다.
    """
    rows = edition_posts(date)
    if diversify:
        head: List[Dict[str, Any]] = []
        rest: List[Dict[str, Any]] = []
        seen = set()
        for row in rows:
            cat = row.get("category") or ""
            if cat and cat in seen:
                rest.append(row)
            else:
                seen.add(cat)
                head.append(row)
        rows = head + rest
    return [
        {"title": row["title"], "date": row["date"], "note": make_snippet(row["text"], keywords or [], chars=_EDITION_SNIPPET_CHARS), "link": row["link"]}
        for row in rows
    ]


def _rank_edition(edition: List[Dict[str, Any]], topical: List[str]) -> List[tuple]:
    """지면 글 중 질문 키워드가 걸린 것을 (점수, 글)로. 점수 = 걸린 키워드 수 + 제목에서 걸린 키워드 수 x 2.
    동점이면 지면 순서(1면·최신) 그대로 — sort 가 안정 정렬이다."""
    scored = []
    for e in edition:
        text = f"{e['title']} {e['note']}"
        hits = [k for k in topical if k in text]
        if hits:
            scored.append((len(hits) + sum(2 for k in hits if k in e["title"]), e))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return scored


def retrieve_evidence(message: str, limit: int = 4, keywords: Optional[List[str]] = None, days: int = 7, chronological: bool = False, edition: Optional[List[Dict[str, Any]]] = None) -> List[Dict[str, Any]]:
    """질문과 맞는 최근 기사를 근거 후보로 돌려준다. 넓은 질문은 오늘 지면·오늘 기사, 아니면 키워드 매칭(여러 키워드에 걸린 기사 우선).

    edition: 그날 지면 근거(호출부가 한 번만 조회해 넘긴다). 넘기지 않으면 직접 조회한다.
    당일 지면이 있으면 그것을 먼저 쓰고, 원천 기사 검색 결과를 뒤에 붙인다(같은 기사는 링크로 한 번만).
    """
    kws = keywords if keywords is not None else extract_keywords(message)
    topical = [k for k in kws if k not in _BROAD_WORDS and not re.fullmatch(r"\d+가지", k)]
    if edition is None:
        edition = [] if chronological else edition_evidence(kws, diversify=is_broad(message))
    if not topical:
        if not is_broad(message):
            return []
        if len(edition) >= limit:  # 오늘 지면이 넉넉하면 원천 기사는 더 보지 않는다(어제 기사가 '오늘'로 섞이지 않게)
            return edition[:limit]
        try:
            rows = _search(None, days=1, limit=limit)
            if len(rows) < 3:  # 하루치가 적으면(새벽·주말) 사흘로 넓혀 '오늘의 주요 뉴스'가 비지 않게 한다
                rows = _search(None, days=3, limit=limit)
        except Exception as e:
            logger.warning("[lens-chat] 최신 기사 조회 실패: %s", e)
            rows = []
        return merge_evidence(edition, [to_evidence(a, []) for a in rows], cap=limit)
    hits: Dict[str, Dict[str, Any]] = {}
    for kw in kws:
        try:
            rows = _search(kw, days=days)
            # 본문 매칭은 최신순 10건이라 흔한 낱말('유가', '규제')에서는 제목에 키워드가 든 기사가 밀려 빠진다 — 제목 매칭을 따로 더 건진다.
            rows = rows + [a for a in _search(kw, days=days, title_only=True) if a["news_id"] not in {r["news_id"] for r in rows}]
        except Exception as e:  # 한 키워드 실패가 전체를 막지 않게 한다
            logger.warning("[lens-chat] search_articles 실패 %s: %s", kw, e)
            continue
        for a in rows:
            entry = hits.setdefault(a["news_id"], {"article": a, "score": 0})
            entry["score"] += 1 + (2 if kw in (a.get("title_ko") or "") else 0)
    ranked = sorted(hits.values(), key=lambda h: (h["score"], h["article"].get("published_at") or ""), reverse=True)
    picked = [h["article"] for h in ranked[:limit]]
    if chronological:  # 날짜순 정리는 원문 발행시각 순서라 지면 글을 섞지 않는다(호출부가 edition 을 비워 넘긴다)
        picked.sort(key=lambda a: str(a.get("published_at") or ""))
        return [to_evidence(a, kws) for a in picked]
    # 오늘 지면에서 이 질문의 키워드가 걸린 글을 먼저 쓴다(오늘 보도가 가장 최신 근거) — 다만 낱말 하나만 스친 약한 일치는
    # 원천 기사 뒤로 보낸다(오늘 기사라는 이유만으로 무관한 글이 앞서면 답이 어긋난다 — 2026-12-17 실측).
    scored = _rank_edition(edition, topical)
    strong = [e for score, e in scored if score >= 3]
    weak = [e for score, e in scored if score < 3]
    return merge_evidence(strong + [to_evidence(a, kws) for a in picked], weak, cap=limit)


def to_evidence(article: Dict[str, Any], keywords: Optional[List[str]] = None) -> Dict[str, Any]:
    published = str(article.get("published_at") or "")
    date = f"{published[5:7]}.{published[8:10]}" if len(published) >= 10 else ""
    return {
        "title": article.get("title_ko", ""),
        "date": date,
        "note": make_snippet(article.get("content_ko") or "", keywords or []),
        "link": article.get("original_link") or article.get("url") or "",
    }


def clean_history(raw: Any) -> List[Dict[str, str]]:
    """요청으로 받은 이전 대화를 안전한 형태로 줄인다(최근 6개, 길이 제한)."""
    if not isinstance(raw, list):
        return []
    out = []
    for m in raw:
        if isinstance(m, dict) and m.get("role") in ("user", "assistant") and isinstance(m.get("content"), str) and m["content"].strip():
            out.append({"role": m["role"], "content": m["content"].strip()[:_HISTORY_CHARS]})
    return out[-_MAX_HISTORY:]


def clean_prev_evidence(raw: Any) -> List[Dict[str, Any]]:
    """직전 답변의 근거 카드(최대 3건). 이어 묻는 질문의 근거로 다시 쓴다."""
    if not isinstance(raw, list):
        return []
    out = []
    for e in raw[:3]:
        if isinstance(e, dict) and isinstance(e.get("title"), str) and e["title"].strip():
            out.append({
                "title": e["title"].strip()[:200],
                "date": str(e.get("date", ""))[:10],
                "note": re.sub(r"\s+", " ", str(e.get("note", ""))).strip()[:_SNIPPET_CHARS],
                "link": str(e.get("link", ""))[:500],
            })
    return out


_RESEARCH_CAP = 8


def research(topic: str, base: Optional[List[Dict[str, Any]]] = None) -> List[Dict[str, Any]]:
    """보고서용 연구 단계 — 답변이 인용한 카드(base)와 별개로 주제 기사를 14일에서 넓게 모아 합친다.
    모델 호출 없이 규칙 기반 검색만 쓰고(비용 0), 근거가 부족할 때만 기존 플래너를 쓴다. 상한: 검색어 8개, 근거 8건."""
    base = list(base or [])
    topic = (topic or "").strip()[:100]
    if not topic:
        return base
    try:
        kws = extract_keywords(topic)
        found = retrieve_evidence(topic, limit=_RESEARCH_CAP, keywords=kws, days=14, chronological=True)
        if len(found) + len(base) < 3:
            planned = expand_plan(plan_queries(topic, []))
            found += retrieve_evidence(topic, limit=_RESEARCH_CAP, keywords=planned, days=14, chronological=True)
    except Exception as e:
        logger.warning("[lens-chat] research 실패: %s", e)
        return base
    # 제목에 주제어가 든 기사를 먼저 쓴다. 본문에서 잠깐 언급된 기사는 제목 기사가 모자랄 때만 채운다(출처 목록의 잡음 방지).
    topical = [k for k in kws if k not in _BROAD_WORDS]
    in_title = [e for e in found if any(k in e["title"] for k in topical)]
    rest = [e for e in found if e not in in_title]
    picked = in_title + (rest if len(in_title) + len(base) < 2 else [])
    return merge_evidence(base, picked, cap=_RESEARCH_CAP)


def _evidence_key(evidence: Dict[str, Any]) -> str:
    """같은 기사인지 가리는 키 — 원문 링크가 있으면 링크, 없으면 제목.
    지면 글의 제목(LENS 머리글)과 원천 기사 제목이 달라도 같은 기사면 한 번만 싣기 위함이다."""
    return (evidence.get("link") or "").strip() or (evidence.get("title") or "")


def merge_evidence(fresh: List[Dict[str, Any]], prev: List[Dict[str, Any]], cap: int = _MAX_EVIDENCE) -> List[Dict[str, Any]]:
    seen = {_evidence_key(e) for e in fresh}
    return (fresh + [e for e in prev if _evidence_key(e) not in seen])[:cap]


def _spoken_date(date: str) -> str:
    """'12.15' → '12월 15일'. 모델에 날짜를 말하는 형태로 줘야 '(12.15)로 표시된' 같은 입력 형식 언급이 나오지 않는다."""
    m = re.fullmatch(r"(\d{1,2})\.(\d{1,2})", date or "")
    return f"{int(m.group(1))}월 {int(m.group(2))}일 보도" if m else (date or "날짜 미상")


def build_prompt(message: str, evidence: List[Dict[str, Any]]) -> str:
    today = datetime.now(_KST).strftime("%Y-%m-%d")
    # 에이전트 경로의 근거에는 찾은 각도가 붙어 온다 — 앞에 괄호로 알려 준다(빠른 경로는 각도가 없어 그대로).
    lines = [f"[{i + 1}] {'(' + lens_agent.ANGLES[e['angle']] + ') ' if e.get('angle') in lens_agent.ANGLES else ''}{_spoken_date(e['date'])} · {e['title']} — {e['note']}" for i, e in enumerate(evidence)]
    return f"[오늘] {today}\n[근거 기사]\n" + "\n".join(lines) + f"\n\n[질문]\n{message}"


_SOURCE_LINE = re.compile(r"^\s*근거\s*[:：]\s*([\d\s,]+|없음)\s*$")
_NEXT_LINE = re.compile(r"^\s*다음(?:\s*질문)?\s*[:：]\s*(.+?)\s*$")
_FORMAT_NOISE = re.compile(r"[*`_>\-•]+")


def parse_model_text(raw: str) -> Dict[str, Any]:
    """모델 출력에서 본문과 끝줄의 `근거: 1, 3`, `다음: 질문A | 질문B` 를 분리한다. 근거 줄이 없으면 근거 없음으로 본다."""
    lines = raw.strip().split("\n")
    used: List[int] = []
    chips: List[str] = []
    for _ in range(3):  # 끝에서 최대 3줄까지 형식 줄을 걷어낸다(순서는 무관)
        while lines and not lines[-1].strip():
            lines.pop()
        if not lines:
            break
        line = _FORMAT_NOISE.sub("", lines[-1])  # '**다음:**', '- 근거: 1' 처럼 기호가 섞여도 읽는다
        if (m := _SOURCE_LINE.match(line)):
            used = [int(n) for n in re.findall(r"\d+", m.group(1))] if m.group(1) != "없음" else []
            lines.pop()
        elif (m := _NEXT_LINE.match(line)):
            chips = [c for c in re.split(r"[|｜]", m.group(1))]
            lines.pop()
        else:
            break
    return {"text": "\n".join(lines).strip(), "used": used, "chips": chips}


_CHIP_FORBIDDEN = re.compile(r"사도 돼|살까|팔까|매수|매도|오를까|오를 것|떨어질까|종목 추천")
_CHIP_FRAGMENT = re.compile(r"^\S{1,2}[은는이가을를]\s")  # '대는 왜…'처럼 첫 낱말이 조사만 남은 조각이면 깨진 문구
_CHIP_STRIP = re.compile(r"^[\s\-•·\d.)\]\"'「」]+|[\s\"'「」]+$")


def _bigrams(text: str) -> set:
    t = re.sub(r"[\s?!.,~'\"]", "", text)
    return {t[i:i + 2] for i in range(len(t) - 1)}


def _similar(a: str, b: str) -> bool:
    """짧은 쪽 글자 2-gram의 60% 이상이 겹치면 같은 질문으로 본다('환율 왜 올랐어?' ≈ '환율이 왜 이렇게 올랐어?')."""
    x, y = _bigrams(a), _bigrams(b)
    return bool(x and y) and len(x & y) / min(len(x), len(y)) >= 0.6


_INVISIBLE = re.compile(r"[\u3164\u200b-\u200f\u2060\ufeff\u00a0]")  # 한글 채움 문자, 제로폭 문자 등 — 화면에 안 보이지만 칩 문구에 붙어 나온 적 있음


def clean_chips(raw: List[str], asked: Any) -> List[Dict[str, str]]:
    """모델이 만든 다음 질문을 검증한다 — 길이, 중복, 이미 한 질문 반복(asked: 지금까지 사용자가 한 질문들), 투자 판단 유도를 걸러내고 모자라면 기본 칩으로 채운다."""
    past = [asked] if isinstance(asked, str) else list(asked or [])
    labels: List[str] = []
    for c in raw:
        c = _CHIP_STRIP.sub("", _INVISIBLE.sub("", c))
        if 4 <= len(c) <= 30 and not _CHIP_FORBIDDEN.search(c) and not _CHIP_FRAGMENT.match(c) and not any(_similar(c, p) for p in past + labels):
            labels.append(c)
    pool = [d["label"] for d in FOLLOWUP_CHIPS] + RESERVE_CHIPS
    for label in pool:
        if len(labels) >= 2:
            break
        if not any(_similar(label, p) for p in past + labels):
            labels.append(label)
    for label in pool:  # 그래도 모자라면 반복을 감수하고서라도 칩이 비지 않게 채운다
        if len(labels) >= 2:
            break
        if label not in labels:
            labels.append(label)
    return [{"label": l, "next": "followup"} for l in labels[:2]]


_ARTICLE_NO = re.compile(r"(?:(?:기사|보도|근거|자료)\s*\d+\s*번?|\d+\s*번째?\s*(?:기사|보도|근거|자료))(?P<p>[은는이가을를과와]?)")
_PARTICLE_AFTER_NOUN = {"은": "는", "이": "가", "을": "를", "과": "와"}  # 받침 없는 '기사' 뒤 조사로 맞춘다


def strip_markdown(text: str) -> str:
    """화면은 일반 텍스트라 모델이 쓴 **굵게** 표시가 기호 그대로 보인다 — 기호만 걷어낸다."""
    return re.sub(r"\*\*|__|`", "", text)


def strip_article_numbers(text: str) -> str:
    """모델이 근거를 '3번 기사', '(기사 3)'처럼 번호로 부르면 사용자는 번호를 모르므로 '해당 기사'로 바꾼다(프롬프트가 지켜지지 않을 때의 코드 가드)."""
    return _ARTICLE_NO.sub(lambda m: "해당 기사" + _PARTICLE_AFTER_NOUN.get(m.group("p"), m.group("p")), text)


def build_reply(parsed: Dict[str, Any], evidence: List[Dict[str, Any]], context: str = "", asked: Any = "") -> Dict[str, Any]:
    """모델이 쓴 근거 번호만 카드로 싣는다. 번호가 없으면 본문을 버리고 '근거 부족'으로 답한다."""
    cards = [evidence[n - 1] for n in dict.fromkeys(parsed["used"]) if 1 <= n <= len(evidence)]
    past_questions = [asked] if isinstance(asked, str) else list(asked or [])
    if not cards:
        return {"text": NO_EVIDENCE_TEXT, "evidence": [], "notice": NO_EVIDENCE_NOTICE, "chips": STARTER_CHIPS}
    reply: Dict[str, Any] = {"text": strip_markdown(strip_article_numbers(parsed["text"])), "evidence": cards, "chips": clean_chips(parsed.get("chips", []), asked)}
    if not numbers_supported(parsed["text"], cards, context, " ".join(past_questions)):
        reply["notice"] = NUMBER_UNVERIFIED_NOTICE
    return reply



_EDITOR_TALK_SYSTEM = (
    "서울경제 AI LENS 에디터로서 독자의 질문에 한국어 해요체로 답하세요. "
    "질문에 바로 답하고 한 문단, 3문장 이내로 끝내세요. "
    "독자가 신청이나 일정을 묻는다면 확인할 조건과 다음 행동을 알려 주세요.\n"
    "기사에 나온 사실만 사용하세요. 질문이 지정한 지역·대상·시점과 일치하는 보도만 근거로 쓰세요. "
    "묻지 않은 지역과 비교하거나 다른 주제의 기사로 넘어가지 마세요. "
    "다른 지역의 금액이 섞인 질문은 물어본 지역에 해당하는 금액만 바로잡아 주세요.\n"
    "나이만 알려준 독자에게는 나이 기준과 별도로 소득 등 나머지 요건을 확인해야 한다고 답하세요. "
    "예를 들어 첫 문장은 “나이 기준에는 들어요. 다만 소득과 무주택 요건도 충족해야 해요.”처럼 씁니다. 독자가 말한 숫자를 되풀이하거나 남은 날짜를 계산하지 마세요. "
    "기사에 없는 신청 결과, 정류장, 일정이나 전망을 추측하지 마세요. "
    "일부만 확인되면 그 사실과 남은 확인 방법을 알려 주세요. "
    "확인할 방법이 기사에 없으면 사이트 주소나 연락처를 지어내지 마세요. "
    "투자 추천이나 매매 판단은 하지 마세요.\n"
    "질문에 먼저 답하면서 에디터의 관심사에 맞는 기사 내용을 고르세요. "
    "민철은 수치와 비교 기준, 하은은 기사 속 당사자의 말과 입장, 준서는 일정과 절차, "
    "소율은 독자가 일상에서 확인할 일을 먼저 짚으세요. 해당 근거가 없으면 생략하세요. "
    "관점을 설명하는 별도 문단, 에디터 이름, “제도 측면에서” 같은 표현은 쓰지 마세요.\n"
    "평문으로 답하고 본문에 기사 번호를 넣지 마세요. "
    "마지막 줄은 실제로 사용한 기사 번호만 '근거: 1' 또는 '근거: 1, 2'로 쓰세요. "
    "질문에 맞는 보도가 없으면 '근거: 없음'으로 끝내세요."
)

def _call_model(prompt: str, history: List[Dict[str, str]], persona: str = "default", agent: bool = False, *, editor_talk: bool = False) -> str:
    messages = list(history) + [{"role": "user", "content": prompt}]
    # Bedrock 은 첫 메시지가 user 여야 한다.
    while messages and messages[0]["role"] != "user":
        messages.pop(0)
    if editor_talk:
        return lens_bedrock.invoke(lens_bedrock.CHAT_MODEL_ID, _EDITOR_TALK_SYSTEM, messages, 350, kind="editor-talk")
    return lens_bedrock.invoke(lens_bedrock.CHAT_MODEL_ID, system_prompt(persona, agent), messages, 1000 if agent else 800, kind="agent-write" if agent else "chat", cache_system=True)


_MAX_PLAN_QUERIES = 4
_MAX_PLAN_SEARCHES = 8
_THIN = 2  # 규칙 기반 검색 근거가 이보다 적으면 질문을 검색어로 풀어 다시 찾는다(상한: 1회)

_PLAN_SYSTEM = (
    "당신은 뉴스 검색어 설계자입니다. 사용자 질문(과 이전 대화)을 보고, 서울경제 기사 본문·제목에 실제로 나올 법한 "
    "핵심 명사 검색어를 만듭니다.\n"
    "- 검색어는 1~2단어의 구체적 명사(예: '환율', '반도체 수출', '소비 둔화', '기준금리')로 3~4개.\n"
    "- 감정·추상 질문은 그 배경이 되는 경제 이슈로 바꿉니다(예: '경기 안 좋아 막막' → '경기 둔화', '소비 위축', '고용').\n"
    "- 종목·전망 질문은 해당 기업과 실적·주가 보도를 찾는 검색어로 바꿉니다.\n"
    "- 비교·변화 질문은 대상 + 시점 표현이 아니라 대상 + 핵심 지표(예: '환율 상승', '원달러')로 만듭니다.\n"
    "- 이어 묻는 질문('그럼 한국은?', '그 회사는 지금 어때?')은 이전 대화의 주제와 직전 근거 기사를 합쳐, 그 자체로 검색되는 독립된 검색어로 바꿉니다"
    "(예: 앞서 '테슬라 자율주행'을 다뤘고 질문이 '그럼 한국은 왜 안 되고 있다는 거야? 현대차는?' → '현대차 자율주행', '한국 자율주행 규제')."
    "질문에 없는 주제를 새로 지어내지 않습니다.\n"
    "- 반드시 JSON 한 개만 출력: {\"queries\": [\"...\", \"...\"]}"
)


def _call_planner(message: str, history: List[Dict[str, str]], prev_evidence: Any = None) -> str:
    ctx = "\n".join(f"{'사용자' if m['role'] == 'user' else '답변'}: {m['content'][:200]}" for m in history[-4:])
    # 직전 근거 기사 제목 — 이어 묻는 질문에서 대상과 주제를 되짚는 실마리다(요지는 넣지 않아 비용을 억제한다).
    cards = [e["title"] for e in clean_prev_evidence(prev_evidence)]
    prompt = (f"[이전 대화]\n{ctx}\n\n" if ctx else "")
    prompt += ("[직전 근거 기사]\n" + "\n".join(f"- {t}" for t in cards) + "\n\n") if cards else ""
    return lens_bedrock.invoke(lens_bedrock.CHAT_MODEL_ID, _PLAN_SYSTEM, [{"role": "user", "content": prompt + f"[질문]\n{message}"}], 160, kind="plan")


def expand_plan(queries: List[str]) -> List[str]:
    """ILIKE 는 구절 전체가 본문에 그대로 있어야 걸리므로, 구절과 낱말을 함께 검색한다(구절·여러 낱말에 걸린 기사가 위로 올라온다)."""
    words = [w for q in queries for w in q.split() if len(w) >= 2 and w not in KOREAN_STOPWORDS]
    return list(dict.fromkeys(queries + words))[:_MAX_PLAN_SEARCHES]


_PLAN_CACHE = TTLCache(max_items=500, ttl_seconds=3600)
_REPLY_CACHE = TTLCache(max_items=300, ttl_seconds=600)


def plan_queries(message: str, history: List[Dict[str, str]], prev_evidence: Any = None) -> List[str]:
    """질문을 검색어 3~4개로 풀어쓴다. 실패하면 빈 목록(규칙 기반 검색 결과로만 답한다). 대화 이력이 없는 질문은 같은 질문이 다시 오면 결과를 재사용한다."""
    key = normalize(message) if not history else None
    if key is not None and (hit := _PLAN_CACHE.get(key)) is not None:
        return hit
    try:
        raw = _call_planner(message, history, prev_evidence)
        m = re.search(r"\{.*\}", raw, re.S)
        data = json.loads(m.group(0)) if m else {}
        qs = [q.strip() for q in data.get("queries", []) if isinstance(q, str) and 2 <= len(q.strip()) <= 20]
        out = list(dict.fromkeys(qs))[:_MAX_PLAN_QUERIES]
        if key is not None and out:
            _PLAN_CACHE.set(key, out)
        return out
    except Exception as e:
        logger.warning("[lens-chat] 검색어 풀어쓰기 실패: %s", e)
        return []


def _agent_reply(message: str, hist: List[Dict[str, str]], prev_evidence: Any, persona: str) -> Optional[Dict[str, Any]]:
    """에이전트 경로: 모델이 여러 각도로 근거를 모으고(lens_agent.gather), 답 쓰기·검증은 빠른 경로와 같은 코드를 쓴다.
    근거를 못 모았거나 답이 근거를 하나도 못 달면 None — 호출한 쪽이 빠른 경로로 되돌린다."""
    gathered = lens_agent.gather(message, hist, clean_prev_evidence(prev_evidence))
    if not gathered.evidence:
        return None
    context = " ".join(m["content"] for m in hist if m["role"] == "assistant")
    asked_all = [message] + [m["content"] for m in hist if m["role"] == "user"]
    reply = build_reply(parse_model_text(_call_model(build_prompt(message, gathered.evidence), hist, persona, agent=True)), gathered.evidence, context, asked_all)
    if not reply["evidence"]:
        return None
    covered = list(dict.fromkeys(c["angle"] for c in reply["evidence"] if c.get("angle")))
    # 다음 질문은 모델이 아니라 서버가 정한다: 아직 다루지 않은 각도 2개(모두 다뤘으면 모델이 만든 칩을 그대로 둔다).
    reply["chips"] = lens_agent.angle_chips(covered) or reply["chips"]
    reply["steps"] = gathered.steps
    reply["angles"] = lens_agent.angle_summary(covered)
    return reply


def _try_agent(agent_gate: Optional[Callable[[], bool]], message: str, hist: List[Dict[str, str]], prev_evidence: Any, persona: str) -> Optional[Dict[str, Any]]:
    """에이전트 경로를 쓸 수 있는 사용자(롤아웃 + 사용자별 한도)일 때만 시도한다. 어떤 오류든 None으로 돌려 빠른 경로가 이어 답하게 한다."""
    if agent_gate is None or not agent_gate():
        return None
    try:
        return _agent_reply(message, hist, prev_evidence, persona)
    except Exception as e:
        logger.warning("[lens-agent] 실패, 빠른 경로로 되돌림: %s", e)
        return None



_EDITOR_MUNICIPALITY = re.compile(r"(?<![가-힣])([가-힣]{2,10}[시군])(?:에서는|에서|에도|에|의|은|는|이|가)?(?![가-힣])")


def _scope_editor_evidence(question: str, evidence: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """시·군이 명시된 질문에서 제목에 다른 시·군이 명시된 기사를 제외한다."""
    locations = set(_EDITOR_MUNICIPALITY.findall(question))
    if len(locations) != 1:
        return evidence
    return [
        card for card in evidence
        if not (in_title := set(_EDITOR_MUNICIPALITY.findall(card["title"]))) or locations & in_title
    ]


def _write_editor_reply(message: str, question: str, hist: List[Dict[str, str]], evidence: List[Dict[str, Any]], persona: str) -> Dict[str, Any]:
    # 원문 수치와 문장부호도 캐시에서 구분한다(12.5와 125 등).
    key = "editor-talk:" + json.dumps([persona, question, message, evidence], sort_keys=True, ensure_ascii=False) if not hist else None
    if key is not None and (cached := _REPLY_CACHE.get(key)) is not None:
        logger.info("[editor-talk] result=cache")
        return cached

    parsed = parse_model_text(_call_model(build_prompt(message, evidence), hist, persona, editor_talk=True))
    asked = [question] + [m["content"] for m in hist if m["role"] == "user"]
    reply = build_reply(parsed, evidence, asked=asked)
    cards = reply["evidence"]
    if not cards or not reply["text"].strip() or any(n < 1 or n > len(evidence) for n in parsed["used"]):
        logger.info("[editor-talk] result=no_citation")
        return {"text": NO_EVIDENCE_TEXT, "evidence": [], "notice": NO_EVIDENCE_NOTICE, "chips": STARTER_CHIPS}

    source_text = " ".join(f"{card['title']} {card['note']} {_spoken_date(card['date'])}" for card in cards)
    if "notice" in reply or not all_numbers_supported(reply["text"], source_text, question):
        logger.info("[editor-talk] result=unverified_numbers")
        return {
            "text": "기사에서 질문의 수치를 확인하기 어려워요. 아래 기사에서 적용 대상과 시점을 확인해 보세요.",
            "evidence": cards,
            "chips": FOLLOWUP_CHIPS,
        }
    if key is not None:
        _REPLY_CACHE.set(key, reply)
    return reply


def generate_lens_reply(message: str, history: Any = None, prev_evidence: Any = None, persona: str = "default", agent_gate: Optional[Callable[[], bool]] = None, pinned: Optional[Dict[str, Any]] = None, *, editor_question: Optional[str] = None) -> Dict[str, Any]:
    """agent_gate: 이 요청에 에이전트 경로를 써도 되는지(롤아웃 대상이고 한도가 남았는지) 알려 주는 함수. None이면 항상 빠른 경로.
    pinned: 대화방 사안 원문 카드(story_evidence). 있으면 근거 1순위로 고정하고 출처 카드도 맨 앞에 둔다. 에이전트 경로는 쓰지 않는다.
    editor_question: 말투 지시를 제외한 에디터 톡 질문. 기사 검색 뒤 작성 모델을 최대 한 번 쓴다."""
    hist = clean_history(history)
    editor_talk = editor_question is not None
    question = editor_question if editor_question is not None else message
    if pinned:
        agent_gate = None
    if _THANKS.match(question):
        return {"text": "도움이 됐다면 좋아요. 궁금한 게 생기면 또 물어봐 주세요.", "evidence": [], "chips": STARTER_CHIPS}
    agent_tried = False
    if not editor_talk and lens_agent.wants_agent(question):  # 비교·인과·전망·찬반·영향 질문은 여러 각도로 모은다
        agent_tried = True
        if (r := _try_agent(agent_gate, message, hist, prev_evidence, persona)) is not None:
            return r
    kws = search_keywords(question, hist)
    timeline = is_timeline(question)
    # 당일 지면을 한 번만 조회해 검색·재검색이 함께 쓴다. 날짜순 정리(timeline)는 원문 발행시각 순서라 지면 글을 뺀다.
    edition: List[Dict[str, Any]] = [] if timeline else edition_evidence(kws, diversify=is_broad(question))
    fresh = retrieve_evidence(question, limit=6 if timeline else 4, keywords=kws, days=14 if timeline else 7, chronological=timeline, edition=edition)
    cap = 6 if timeline else _MAX_EVIDENCE
    # 이어 묻기는 방금 보여 준 근거가 대화의 중심이다 — 새 검색 결과(낱말 매칭 잡음 포함)가 그 자리를 밀어내지 않도록 이전 카드를 앞에 둔다.
    # 에디터 톡의 이전 질문은 검색에만 활용하고 근거 카드는 서버에서 다시 찾는다.
    prev_cards = clean_prev_evidence(prev_evidence) if not editor_talk and is_followup(question, hist) else []
    evidence = merge_evidence(([pinned] if pinned else []) + prev_cards, fresh, cap=cap)
    planned: List[str] = []
    # 빠른 경로의 근거가 빈약하면 에이전트가 다시 찾는다(켜져 있고 아직 안 써 봤을 때). 없으면 아래에서 플래너로 한 번 더 찾는다.
    if not editor_talk and len(evidence) < _THIN and not agent_tried and (r := _try_agent(agent_gate, message, hist, prev_evidence, persona)) is not None:
        return r
    # 판단 기준은 '새로 찾은 근거'다 — 이어 묻기에서 직전 카드가 있어도 새 검색이 얇으면 질문을 독립된 검색어로 다시 써서 한 번 더 찾는다.
    if not editor_talk and len(fresh) < _THIN and len(evidence) < cap:
        planned = plan_queries(message, hist, prev_cards)
        if planned:
            more = retrieve_evidence(message, limit=5, keywords=expand_plan(planned), edition=edition)
            evidence = merge_evidence(([pinned] if pinned else []) + prev_cards, fresh + more, cap=cap)
    # 질문 원문은 남기지 않고 검색 경로(키워드·플래너 검색어·근거 수)만 남긴다 — 골든셋 실패 원인 추적용
    if editor_talk:
        evidence = _scope_editor_evidence(question, evidence)
        logger.info("[editor-talk] evidence=%d first_turn=%s", len(evidence), not hist)
    else:
        logger.warning("[lens-chat] trace kws=%s planned=%s fresh=%d evidence=%d titles=%s", kws, planned, len(fresh), len(evidence), [e["title"][:24] for e in evidence])
    if not evidence:
        return {"text": NO_EVIDENCE_TEXT, "evidence": [], "notice": NO_EVIDENCE_NOTICE, "chips": STARTER_CHIPS}
    if editor_talk:
        return _write_editor_reply(message, question, hist, evidence, persona)
    context = " ".join(m["content"] for m in hist if m["role"] == "assistant")
    # 응답 캐시: 대화 이력이 없는 첫 질문이고 근거 기사가 같으면 저장한 답을 돌려준다(모델 호출 0).
    cache_key = reply_key(message, persona, evidence) if not hist else None
    if cache_key is not None and (cached := _REPLY_CACHE.get(cache_key)) is not None:
        logger.warning("[lens-chat] reply-cache hit")
        return pin_story_first(cached, pinned)
    asked_all = [message] + [m["content"] for m in hist if m["role"] == "user"]
    reply = build_reply(parse_model_text(_call_model(build_prompt(message, evidence), hist, persona)), evidence, context, asked_all)
    # 자체 점검: 후보가 있는데도 근거 부족으로 거절됐고 플래너를 아직 안 썼다면, 질문을 검색어로 풀어 새 후보로 한 번만 다시 답한다(상한 1회).
    if not reply["evidence"] and not planned:
        planned = plan_queries(message, hist, prev_cards)
        known = {e["title"] for e in evidence}
        plan_words = [w for q in planned for w in q.split() if len(w) >= 2]
        # 새 후보는 제목이나 요지에 플래너가 푼 낱말이 실제로 든 기사만 쓴다(재시도가 엉뚱한 기사를 근거로 끌어오지 않게).
        extra = [e for e in retrieve_evidence(message, limit=5, keywords=expand_plan(planned), edition=edition) if e["title"] not in known and any(w in e["title"] + e["note"] for w in plan_words)] if planned else []
        logger.warning("[lens-chat] retry planned=%s new=%d titles=%s", planned, len(extra), [e["title"][:24] for e in extra])
        if extra:
            evidence = merge_evidence(extra, evidence)
            retried = build_reply(parse_model_text(_call_model(build_prompt(message, evidence), hist, persona)), evidence, context, asked_all)
            if retried["evidence"]:
                reply = retried
    reply = pin_story_first(reply, pinned)
    if cache_key is not None:
        _REPLY_CACHE.set(cache_key, reply)
    return reply
