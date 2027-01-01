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
    "개": "items", "건": "items", "곳": "items", "명": "people", "기": "facilities",
}

_UNIT_PATTERN = (
    r"조\s*원|억\s*원|만\s*원|테라와트시|기가와트|퍼센트|TWh|GW|%|"
    r"원|번|차례|회|개|건|곳|명|기"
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


# ── 원문 수치의 같은 값 다른 표기 ─────────────────────────────
# 2026-12-12 텍스트 모델 비교(기사 8건 × 5모델)에서 영상 탈락 20건 중 대부분이 아래 세 가지 오탐이었다.
#   1) 띄어 쓴 복합 금액: 원문 '6조 7892억 원'은 (7892, krw_eok)로만 읽혀, 영상 통계 컷 '67892억 원'·
#      '8.5조 원'('8조 5000억 원')·'1조 674억 원'의 환산 표기가 원문에 없는 수치로 걸렸다.
#   2) 분수: 원문 '5분의 1 이상'을 '20퍼센트 이상'으로 옮기면 걸렸다.
#   3) 0: 원문 '단 한 건도 없었다'를 '기소 0건'으로 옮기면 걸렸다.
# 원문 쪽에만 같은 값의 다른 표기를 더한다. 출력 쪽 판정과 가드레일 목록은 그대로라 새 수치는 여전히 막힌다.
# 1)·2) 단위 환산은 영상만 허용한다(allow_converted_units). 영상 통계 컷은 값과 단위를 따로 적어야 해서
# 환산이 불가피하다. 레터·팟캐스트는 2026-12-07 결정대로 '11조 6854억 → 11.6854조' 같은 표기 변경을
# 계속 반려한다(독자·낭독에 어색하고, 원문 표기로 되돌리게 하는 편이 안전).
# 3) 0은 표기 변경이 아니라 같은 말이라 모든 포맷에 허용한다.
_MULTIPLIER = {"조": Decimal(10) ** 12, "억": Decimal(10) ** 8, "만": Decimal(10) ** 4, "천": Decimal(10) ** 3}
_MONEY_SCALES = (("krw", Decimal(1)), ("krw_man", _MULTIPLIER["만"]),
                 ("krw_eok", _MULTIPLIER["억"]), ("krw_jo", _MULTIPLIER["조"]))
_NUM = r"\d[\d,]*(?:\.\d+)?"
_COMPOUND_RE = re.compile(
    rf"(?<![\w.])((?:{_NUM}\s*[조억만천]\s*)+(?:{_NUM})?)\s*(원|명|개|건|곳|번|차례|회|기)?"
)
_PART_RE = re.compile(rf"({_NUM})\s*([조억만천])?")
_FRACTION_RE = re.compile(r"(?<!\d)(\d+)\s*분의\s*(\d+)")
_NONE_RE = re.compile(r"한\s*(건|명|개|번|차례|회|곳)도")


def _decimal(raw: str) -> Decimal | None:
    try:
        return Decimal(raw.replace(",", ""))
    except InvalidOperation:
        return None


# ── 한글 수사(2026-12-21) ──────────────────────────────────────
# 원문 "세 차례"를 레터가 "3차례"로 옮기면 원문에 없는 수치로 반려됐다(12/19 일본은행 편 3회 연속).
# 반대로 출력의 "일곱 번째"는 숫자로 읽지 않아 원문 대조를 아예 건너뛰었다.
# 원문 쪽은 한~열·스무를 모두 숫자로 더하고, 출력 쪽은 관용구("한 번 더", "두 번 다시")와
# "열 곳(열다)" 오독을 피하려고 셋~아홉만 숫자로 읽는다.
_KO_NUMERALS = {"한": 1, "두": 2, "세": 3, "네": 4, "다섯": 5, "여섯": 6, "일곱": 7, "여덟": 8, "아홉": 9, "열": 10, "스무": 20}
# 단위 글자로 시작하는 다른 낱말("세 건물", "세 회사", "네 개발사", "두 명동")은 수량이 아니다.
_KO_UNIT = r"(번(?!호|역|지)|차례|회(?!사|의|장|복|계|담|원)|곳|개(?!발|선|편|정|월|혁|최|인)|명(?!동|단|칭|확|령|품)|건(?!물|설|강|축|전|의))"


def _ko_count_re(numerals: list[str]) -> re.Pattern:
    alt = "|".join(sorted(numerals, key=len, reverse=True))
    return re.compile(rf"(?<![가-힣])({alt})\s*{_KO_UNIT}")


_KO_SOURCE_RE = _ko_count_re(list(_KO_NUMERALS))
_KO_OUTPUT_RE = _ko_count_re(["세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"])


def _ko_count_claims(text: str, rx: re.Pattern) -> set[tuple[str, str]]:
    claims: set[tuple[str, str]] = set()
    for word, unit in rx.findall(text):
        unit_class = _UNIT_CLASS.get(unit)
        if unit_class:
            claims.add((str(_KO_NUMERALS[word]), unit_class))
    return claims


# ── 복합 금액의 앞자리만 쓴 근삿값(2026-12-21) ─────────────────
# 원문 "2284조 6781억 원"은 (6781, 억원)으로만 읽혀, 웹툰 자막 "약 2284조 원"이 원문에 없는 수치로 걸렸다.
# 뒷자리를 버린 값이므로 근삿값 표시(약·여·넘게·이상·가량·남짓)가 함께 있을 때만 인정한다 — 표시 없이 "2284조 원"이라 쓰면 여전히 걸린다.
_LEADING_RE = re.compile(rf"(?<![\w.])({_NUM})\s*(조|억|만)\s*{_NUM}\s*[억만천]")
_APPROX_RE = re.compile(rf"(?:약|대략|얼추)\s*({_NUM})\s*(조\s*원|억\s*원|만\s*원|조|억|만)|({_NUM})\s*(조|억|만)\s*(?:원\s*(?:이|을)?\s*)?(?:여|넘|이상|가량|남짓|안팎|규모|대)")
_LEADING_UNIT = {"조": "krw_jo", "억": "krw_eok", "만": "krw_man"}


def _leading_claims(text: str) -> set[tuple[str, str]]:
    return {(_normalize_number(n), _LEADING_UNIT[u]) for n, u in _LEADING_RE.findall(text)}


def _approx_claims(text: str) -> set[tuple[str, str]]:
    out: set[tuple[str, str]] = set()
    for n1, u1, n2, u2 in _APPROX_RE.findall(text):
        n, u = (n1, u1) if n1 else (n2, u2)
        out.add((_normalize_number(n), _LEADING_UNIT[re.sub(r"\s*원", "", u)]))
    return out


# ── 원문 제목·부제의 금액(2026-12-21) ──────────────────────────
# 신문 제목은 "95조 늘때 상호금융 22조 급감"처럼 '원'을 빼고 반올림해 쓴다. publishing.compose_article_text 가
# 입력 맨 앞에 [원문 제목]·[원문 부제] 줄로 넣으므로, 그 줄의 '조·억·만'은 원화 금액으로 읽는다(달러는 제외).
_HEADLINE_LINE_RE = re.compile(r"^\[원문 (?:제목|부제)\][^\n]*", re.MULTILINE)
_HEADLINE_MONEY_RE = re.compile(rf"(?<![\w.])({_NUM})\s*(조|억|만)(?!\s*(?:원|달러|弗|유로|엔|위안))")


def _headline_claims(text: str) -> set[tuple[str, str]]:
    claims: set[tuple[str, str]] = set()
    for line in _HEADLINE_LINE_RE.findall(text):
        for n, u in _HEADLINE_MONEY_RE.findall(line):
            claims.add((_normalize_number(n), _LEADING_UNIT[u]))
    return claims


def _zero_claims(text: str) -> set[tuple[str, str]]:
    """'한 건도 없었다' → (0, items). 원문 대조용."""
    return {("0", _UNIT_CLASS[unit]) for unit in _NONE_RE.findall(text) if _UNIT_CLASS.get(unit)}


def _converted_claims(text: str) -> set[tuple[str, str]]:
    """원문 금액·분수를 다른 단위로 환산한 값. 원문 대조용으로만 쓴다."""
    claims: set[tuple[str, str]] = set()
    for amount, unit in _COMPOUND_RE.findall(text):
        total = Decimal(0)
        has_big = False
        for number, mult in _PART_RE.findall(amount):
            value = _decimal(number)
            if value is None:
                break
            total += value * _MULTIPLIER.get(mult, Decimal(1))
            has_big = has_big or mult in ("조", "억")
        else:
            if unit == "원" or (not unit and has_big):
                for unit_class, scale in _MONEY_SCALES:
                    claims.add((_normalize_number(str(total / scale)), unit_class))
            elif unit and _UNIT_CLASS.get(unit):
                claims.add((_normalize_number(str(total)), _UNIT_CLASS[unit]))
    for denominator, numerator in _FRACTION_RE.findall(text):
        if int(denominator):
            pct = Decimal(numerator) * 100 / Decimal(denominator)
            for digits in (0, 1):
                claims.add((_normalize_number(str(round(pct, digits))), "percent"))
    return claims


def unsupported_numeric_claims(output: str, article: str, *, allow_converted_units: bool = False) -> list[str]:
    """출력에만 있는 고위험 수치·단위 조합을 사람이 읽을 수 있게 반환한다.

    allow_converted_units: 원문 금액·분수의 단위 환산('6조 7892억 원' → '67892억 원', '5분의 1' → '20%')을
    허용한다. 값과 단위를 따로 적는 영상 통계 컷용이다.
    """
    original = original_article(article)
    source = (numeric_claims(original) | _zero_claims(original) | _ko_count_claims(original, _KO_SOURCE_RE)
              | _headline_claims(original))
    if allow_converted_units:
        source |= _converted_claims(original)
    # 앞자리만 쓴 근삿값은 출력에 근삿값 표시가 있을 때만 원문 수치로 인정한다.
    source |= _leading_claims(original) & _approx_claims(output)
    unsupported = sorted((numeric_claims(output) | _ko_count_claims(output, _KO_OUTPUT_RE)) - source)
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


# ── 가능성 표현의 세기 ─────────────────────────────────────────
# 2026-12-31 네이버·두나무 편: 원문 "불복 절차를 검토할 수 있다"를 팟캐스트가 "검토하고 있습니다"로 단정했다.
CERTAINTY_GUARDRAIL = (
    "\n\n---\n[단정 표현 가드레일]\n"
    "가능성·추정·계획 표현의 세기와 말한 사람을 원문 그대로 유지한다. 원문이 '~할 수 있다'면 '~하고 있다'·'~했다'·'~할 준비를 한다'로 "
    "바꾸지 않는다. 원문의 해설을 당사자의 발언('~라고 전했다')으로 바꾸지 않고, 비교 대상의 범위"
    "(예: '상위권 간 격차'를 '두 회사 간 격차'로)도 바꾸지 않는다. 마무리 문장에도 똑같이 적용한다."
)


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
