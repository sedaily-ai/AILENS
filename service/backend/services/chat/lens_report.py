"""AI LENS 보고서 초안 생성 — 이용자가 모은 근거 기사로만 문서를 쓰고, 문장마다 근거 번호를 단다.

입력은 대화 화면의 '근거 서랍'에 담긴 기사들이며, 모델은 이 기사 밖의 사실·수치를 쓰지 않는다.
근거 번호가 없는 문장은 그대로 돌려보내 화면이 '근거 없음'으로 표시하게 한다(해석·전망 문장이 여기에 해당).
모델 호출은 챗봇과 같은 inference profile(`BEDROCK_MODEL_ID_CHATBOT`)을 경유한다.
"""
import json
import logging
import re
from typing import Any, Dict, List, Optional

from config.constants import BEDROCK_MODEL_ID_CHATBOT
from services.chat.engine import get_bedrock_client
from services.chat.fact_gate import numbers_supported

logger = logging.getLogger(__name__)

MAX_EVIDENCE = 10
_NOTE_CHARS = 600
_TITLE_CHARS = 200

_SYSTEM = (
    "당신은 서울경제 기사로만 보고서를 쓰는 작성 도우미입니다.\n"
    "- 아래 [근거 기사]에 있는 내용만 사용합니다. 기사에 없는 수치·사실은 쓰지 않습니다.\n"
    "- 사실을 말하는 문장은 반드시 근거 번호를 refs 에 넣습니다. 해석·제언 문장은 refs 를 빈 배열로 둡니다.\n"
    "- 문체는 보고서체(~함, ~임, ~됨)입니다. 섹션은 2~3개, 섹션당 2~4문장입니다.\n"
    "- JSON 한 개만 출력합니다: "
    "{\"title\": \"제목\", \"sections\": [{\"heading\": \"1. 소제목\", \"lines\": [{\"text\": \"문장\", \"refs\": [1]}]}]}"
)


def clean_evidence(raw: Any) -> List[Dict[str, str]]:
    """요청으로 받은 근거 목록을 안전한 형태로 정리한다. 형식이 틀린 항목은 버린다."""
    if not isinstance(raw, list):
        return []
    items: List[Dict[str, str]] = []
    for e in raw[:MAX_EVIDENCE]:
        if not isinstance(e, dict) or not isinstance(e.get('title'), str) or not e['title'].strip():
            continue
        items.append({
            "title": e['title'].strip()[:_TITLE_CHARS],
            "date": str(e.get('date', ''))[:10],
            "note": re.sub(r"\s+", " ", str(e.get('note', ''))).strip()[:_NOTE_CHARS],
            "link": str(e.get('link', ''))[:500],
        })
    return items


def build_prompt(evidence: List[Dict[str, str]], topic: Optional[str]) -> str:
    lines = [f"{i + 1}. {e['title']} ({e['date']}) — {e['note']}" for i, e in enumerate(evidence)]
    head = f"[주제]\n{topic.strip()[:100]}\n\n" if topic and topic.strip() else ""
    return head + "[근거 기사]\n" + "\n".join(lines)


def sanitize_doc(data: Any, evidence: List[Dict[str, str]]) -> Optional[Dict[str, Any]]:
    """모델 출력을 화면 형식으로 정리한다. 범위 밖 근거 번호는 지우고, 쓸 수 있는 문장이 없으면 None."""
    if not isinstance(data, dict) or not isinstance(data.get('sections'), list):
        return None
    valid = range(1, len(evidence) + 1)
    sections = []
    for s in data['sections']:
        if not isinstance(s, dict) or not isinstance(s.get('lines'), list):
            continue
        lines = []
        for ln in s['lines']:
            if not isinstance(ln, dict) or not isinstance(ln.get('text'), str) or not ln['text'].strip():
                continue
            refs = [n for n in dict.fromkeys(ln.get('refs', [])) if isinstance(n, int) and n in valid]
            line: Dict[str, Any] = {"text": ln['text'].strip(), "refs": refs}
            # 근거 번호가 있어도 수치가 그 기사에 없으면 표시한다(숫자 검증).
            if refs and not numbers_supported(line["text"], [evidence[n - 1] for n in refs]):
                line["unverified"] = True
            lines.append(line)
        if lines:
            sections.append({"heading": str(s.get('heading', '')).strip() or "내용", "lines": lines})
    if not sections:
        return None
    title = data.get('title') if isinstance(data.get('title'), str) and data['title'].strip() else "근거 기사 정리 보고서(초안)"
    return {"title": title.strip(), "sections": sections, "sources": evidence}


def parse_model_json(raw: str) -> Any:
    match = re.search(r"\{.*\}", raw, re.S)
    if not match:
        return None
    try:
        return json.loads(match.group(0))
    except json.JSONDecodeError:
        return None


def _call_model(prompt: str) -> str:
    resp = get_bedrock_client().invoke_model(
        modelId=BEDROCK_MODEL_ID_CHATBOT,
        contentType="application/json",
        accept="application/json",
        body=json.dumps({
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": 1800,
            "system": _SYSTEM,
            "messages": [{"role": "user", "content": prompt}],
        }),
    )
    body = json.loads(resp['body'].read())
    return "".join(b.get('text', '') for b in body.get('content', []) if b.get('type') == 'text')


def generate_report(raw_evidence: Any, topic: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """근거가 없거나 모델 출력이 깨지면 None 을 돌려준다(호출 쪽이 오류로 처리)."""
    evidence = clean_evidence(raw_evidence)
    if not evidence:
        return None
    return sanitize_doc(parse_model_json(_call_model(build_prompt(evidence, topic))), evidence)
