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
    "개": "items", "건": "items", "명": "people", "기": "facilities",
}

_UNIT_PATTERN = (
    r"조\s*원|억\s*원|만\s*원|테라와트시|기가와트|퍼센트|TWh|GW|%|"
    r"원|번|차례|회|개|건|명|기"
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


# ── 정당 여야 표기 ─────────────────────────────────────────────
# 모델은 학습 시점의 정치 구도로 어느 정당이 여당인지 추정한다. 2026-12-07 '장동혁 국민의힘 대표'가
# 레터·웹툰·영상에서 "여당 대표"로 쓰였다(원문에는 '여당'이 한 번도 없었다). 집권 구도는 바뀌므로
# 정당 이름과 여야를 코드에 박아 두지 않고, "원문에 쓰인 여야 표현만 쓴다"는 규칙으로 막는다.
_PARTY_ROLE_TERMS = ("여당", "야당", "여권", "야권")
_PARTY_NAMES = ("국민의힘", "민주당", "개혁신당", "조국혁신당", "진보당", "새로운미래", "기본소득당", "사회민주당", "정의당")


def build_party_guardrail(article: str) -> str:
    """정당이 나오는 기사에만 붙이는 짧은 표기 규칙. 정당이 없으면 빈 문자열."""
    source = original_article(article)
    if not any(name in source for name in _PARTY_NAMES):
        return ""
    used = [term for term in _PARTY_ROLE_TERMS if term in source]
    shown = ", ".join(used) if used else "없음"
    return (
        "\n\n---\n[정당 표기 가드레일]\n"
        f"취재 원문에 쓰인 여야 표현: {shown}\n"
        "정당이 여당인지 야당인지는 원문에 그 표현이 있을 때만 쓴다. 원문에 없는 여당·야당·여권·야권은 쓰지 말고 "
        "정당 이름(예: 국민의힘, 개혁신당)으로 쓴다. 학습한 지식으로 어느 정당이 여당인지 판단하지 않는다. 집권 구도는 바뀐다."
    )


def unsupported_party_terms(output: str, article: str) -> list[str]:
    """출력에는 있고 취재 원문에는 없는 여야 표현(여당·야당·여권·야권)."""
    source = original_article(article)
    return [term for term in _PARTY_ROLE_TERMS if term in output and term not in source]


# 팟캐스트 대본 길이 허용 범위(코드펜스·FACT_IDS 줄 제외 글자 수). 운영 podcast 지침의 목표는 380~520자(약 1분)다.
# 2026-12-07 목표를 1,800~2,500자(약 4분) → 900~1,250자(2~3분) → 380~520자(1분)로 줄였다.
# 하한 300: 1분 시험 12건이 329~569자였다. 상한 1700: 2~3분 지침(v9) 대본도 통과시키는 전환 값이다.
# 지침과 코드가 같이 바뀌지 않으면 대본 대부분이 길이로 탈락하므로(PR #311), 코드가 두 지침을 모두 받게 두고
# 지침을 바꾼다. 1분 지침이 자리 잡으면 상한을 700으로 줄인다(그 전에 바꾸면 v9로 되돌릴 때 다시 맞물린다).
PODCAST_MIN_CHARS = 300
PODCAST_MAX_CHARS = 1700


# 금지 화자 표현은 낱말로만 본다. 앞 글자가 한글로 붙은 "문제가·규제가·세제가·최저는"은 1인칭이 아니다.
# 예전 검사는 부분 문자열로 찾아서, 2026-12-03~07 발행 보류 259건 중 54건이 '제가' 하나만으로 걸렸다
# (시험 대본 확인: "규제가", "세제가"). 뒤쪽은 조사가 붙을 수 있어("여러분께") 앞쪽만 막는다.
_FORBIDDEN_SPEAKER = {w: re.compile(rf"(?<![가-힣]){w}") for w in ("여러분", "저는", "제가", "저도")}

# 오프닝 의문형 — 물음표가 없어도 "~까요./~가요./~나요."로 끝나면 질문이다.
# 예전 검사는 "까요·일까요·인가요"만 봐서 "있으신가요."(시험 대본 2건)를 질문이 아니라고 반려했다.
_QUESTION_END = re.compile(r"(까요|가요|나요)[.?]")


def podcast_script_issues(text: str) -> list[str]:
    """TTS 비용을 쓰기 전에 잡을 수 있는 명확한 대본 품질 문제."""
    clean = re.sub(r"^```[^\n]*\n?|\n?```$", "", text.strip())
    clean = re.sub(r"(?m)^\s*FACT_IDS\s*:\s*\[[^\]]*\]\s*$", "", clean).strip()
    issues: list[str] = []
    if len(clean) < PODCAST_MIN_CHARS:
        issues.append(f"대본이 너무 짧음({len(clean)}자, 최소 {PODCAST_MIN_CHARS}자)")
    elif len(clean) > PODCAST_MAX_CHARS:
        issues.append(f"대본이 너무 김({len(clean)}자, 최대 {PODCAST_MAX_CHARS}자)")
    for forbidden, pattern in _FORBIDDEN_SPEAKER.items():
        if pattern.search(clean):
            issues.append(f"금지 화자 표현: {forbidden}")
    if "같은 뉴스, 네 가지 시선. AILENS입니다." not in clean:
        issues.append("고정 오프닝 누락")
    if "같은 뉴스, 네 가지 시선. AILENS였습니다." not in clean:
        issues.append("고정 클로징 누락")
    if not ("?" in clean[:300] or _QUESTION_END.search(clean[:300])):
        issues.append("오프닝 300자 안에 의문형 로그라인 없음")
    if "|---" in clean or re.search(r"(?m)^#{1,6}\s", clean):
        issues.append("TTS에 부적합한 마크다운 표·제목 포함")
    return issues
