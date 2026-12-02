"""기사 기반 텍스트 포맷의 고위험 수치 가드레일.

레터·팟캐스트처럼 한국어 원문을 한국어로 재구성하는 포맷에서, 원문에 없는
금액·비율·물량·횟수를 모델이 새로 만드는 문제를 추가 LLM 호출 없이 막는다.
날짜는 상대 날짜의 절대화가 있어 여기서 비교하지 않고 각 포맷 날짜 검사에 맡긴다.
"""
from __future__ import annotations

import re
from decimal import Decimal, InvalidOperation

_FACT_SHEET_MARKER = "\n\n---\n[공용 팩트시트]"

# 같은 의미의 단위를 한 분류로 묶는다. 73번 ↔ 73차례 같은 윤문은 허용하되
# 73번 ↔ 73%처럼 의미가 바뀌면 막는다.
_UNIT_CLASS = {
    "%": "percent", "퍼센트": "percent",
    "원": "krw", "만원": "krw_man", "억원": "krw_eok", "조원": "krw_jo",
    "GW": "power_gw", "기가와트": "power_gw",
    "TWh": "energy_twh", "테라와트시": "energy_twh",
    "번": "count", "차례": "count", "회": "count",
    "개": "items", "건": "items", "명": "people", "기": "facilities", "대": "machines",
}

_UNIT_PATTERN = (
    r"조\s*원|억\s*원|만\s*원|테라와트시|기가와트|퍼센트|TWh|GW|%|"
    r"원|번|차례|회|개|건|명|기|대"
)
_CLAIM_RE = re.compile(rf"(?<![\w.])(\d[\d,]*(?:\.\d+)?)\s*({_UNIT_PATTERN})")


def original_article(text: str) -> str:
    """모델이 만든 공용 팩트시트를 제외한 취재 원문만 반환한다."""
    return text.split(_FACT_SHEET_MARKER, 1)[0]


def _normalize_number(raw: str) -> str:
    try:
        value = Decimal(raw.replace(",", ""))
    except InvalidOperation:
        return raw.replace(",", "")
    normalized = format(value.normalize(), "f")
    return normalized.rstrip("0").rstrip(".") if "." in normalized else normalized


def _normalize_unit(raw: str) -> str:
    return re.sub(r"\s+", "", raw)


def numeric_claims(text: str) -> set[tuple[str, str]]:
    """(정규화 숫자, 의미 단위) 집합. 날짜와 단위 없는 숫자는 제외한다."""
    claims: set[tuple[str, str]] = set()
    for number, unit in _CLAIM_RE.findall(text):
        unit_class = _UNIT_CLASS.get(_normalize_unit(unit))
        if unit_class:
            claims.add((_normalize_number(number), unit_class))
    return claims


def build_numeric_guardrail(article: str, *, allow_explanatory_conversion: bool = False) -> str:
    """모델 입력에 붙이는 짧은 수치 화이트리스트. 모두 사용하라는 뜻은 아니다."""
    claims = sorted(numeric_claims(original_article(article)))
    if not claims:
        return ""
    rendered = ", ".join(f"{number}:{unit}" for number, unit in claims)
    conversion = (
        "낭독을 위한 감각적 비유는 원문 수치와 의미가 정확히 같을 때만 허용한다. "
        if allow_explanatory_conversion else
        "원문에 없는 배수·비율을 새로 계산하지 않는다. "
    )
    return (
        "\n\n---\n[수치 정확성 가드레일]\n"
        f"취재 원문에서 확인되는 고위험 수치·단위 조합: {rendered}\n"
        "이 목록은 모두 사용하라는 뜻이 아니다. 원문 표기를 유지하고, 목록에 없는 "
        "금액·비율·물량·횟수를 새로운 사실로 만들지 않는다. " + conversion
    )


def unsupported_numeric_claims(output: str, article: str) -> list[str]:
    """출력에만 있는 고위험 수치·단위 조합을 사람이 읽을 수 있게 반환한다."""
    source = numeric_claims(original_article(article))
    unsupported = sorted(numeric_claims(output) - source)
    return [f"{number}:{unit}" for number, unit in unsupported]


def podcast_script_issues(text: str) -> list[str]:
    """TTS 비용을 쓰기 전에 잡을 수 있는 명확한 대본 품질 문제."""
    clean = re.sub(r"^```[^\n]*\n?|\n?```$", "", text.strip())
    clean = re.sub(r"(?m)^\s*FACT_IDS\s*:\s*\[[^\]]*\]\s*$", "", clean).strip()
    issues: list[str] = []
    if len(clean) < 1200:
        issues.append(f"대본이 너무 짧음({len(clean)}자, 최소 1200자)")
    elif len(clean) > 3200:
        issues.append(f"대본이 너무 김({len(clean)}자, 최대 3200자)")
    for forbidden in ("여러분", "저는", "제가", "저도"):
        if forbidden in clean:
            issues.append(f"금지 화자 표현: {forbidden}")
    if "같은 뉴스, 네 가지 시선. AILENS입니다." not in clean:
        issues.append("고정 오프닝 누락")
    if "같은 뉴스, 네 가지 시선. AILENS였습니다." not in clean:
        issues.append("고정 클로징 누락")
    if not ("?" in clean[:300] or re.search(r"(까요|일까요|인가요)\.", clean[:300])):
        issues.append("오프닝 300자 안에 의문형 로그라인 없음")
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", clean) if s.strip()]
    too_long = [len(s) for s in sentences if len(s) > 70]
    if too_long:
        issues.append(f"70자 초과 문장 {len(too_long)}개(최장 {max(too_long)}자)")
    if "|---" in clean or re.search(r"(?m)^#{1,6}\s", clean):
        issues.append("TTS에 부적합한 마크다운 표·제목 포함")
    return issues
