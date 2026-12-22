"""원문 단서로 해당 기사에 필요한 편집 방향 하나를 고른다."""
import re
from typing import NamedTuple

from claim_guard import original_article


def source_text(source: str) -> str:
    return re.sub(r"^\[원문 보도일[^\]]*\].*$", "", original_article(source), flags=re.M)


# 설명자료의 직접인용과 간접인용 모두 처리한다.
_DENIAL = re.compile(
    r"보도(?:에 대해|를| 내용(?:을)?)\s*(?:공식\s*)?반박했|"
    r"(?:작성|공유|배포)[^.!?\n]{0,28}사실이?\s*없다(?:[”\"](?:고|며|라고)|고)\s*(?:밝혔|설명했|반박했)"
)
_COMMISSION = re.compile(
    r"서울경제(?:신문)?(?:가|이|는|은)\s+(?:[가-힣A-Za-z·]+ +){0,4}?"
    r"([가-힣A-Za-z0-9·]{2,24})에(?:게)?\s*(?:분석|조사)?(?:을|를)?\s*의뢰(?:해|한|했|하)"
)


def has_denial(article: str) -> bool:
    return bool(_DENIAL.search(article))


def denial_actor(article: str) -> str | None:
    """반박 문장에 명시된 기관 한 곳만 검토 대상으로 삼는다."""
    denial = _DENIAL.search(article)
    if not denial:
        return None
    prefix = re.split(r"[.!?\n]", article[:denial.start()])[-1]
    actors = re.findall(r"(?:^|\s)(정부|[가-힣]{2,16}(?:위원회|부|처|청|실|공사|은행))(?:은|는|이|가)\s", prefix)
    return actors[0] if len(actors) == 1 else None


def commissioned_by_paper(article: str) -> str | None:
    match = _COMMISSION.search(article)
    return match[1] if match else None


def _paragraphs(article: str) -> list[str]:
    return [line.strip() for line in article.splitlines()
            if line.strip() and not line.strip().startswith("[원문 ")]


def side_topics(article: str) -> dict[int, str]:
    """추가 안건으로 전환하는 문단의 위치만 반환한다. 원문과 반론은 보존한다."""
    title = re.search(r"^\[원문 제목\] (.+)$", article, re.M)
    paragraphs = _paragraphs(article)
    if not title or len(paragraphs) < 3:
        return {}
    terms = {term for term in re.findall(r"[가-힣A-Za-z]{2,}", title[1])
             if term in paragraphs[0] and term not in {"추진", "발표", "없이", "제안", "장관", "회의", "대상"}}
    if len(terms) < 2:
        return {}
    candidates = {}
    for number, line in enumerate(paragraphs, 1):
        if number <= len(paragraphs) // 2 or any(term in line for term in terms):
            continue
        if re.search(r"반박|정정|부인|예외|제외|사실이? 없|해명|단서|반론", line):
            continue
        if line.startswith("아울러 ") or re.search(r"계획도 (?:공개|발표)|별도(?:의)? 안건", line[:140]):
            candidates[number] = line
    return candidates


def price_turn_years(article: str) -> set[str]:
    """내년 상승 뒤 올해보다 낮아진다는 명시적 가격 전망만 찾는다."""
    years = set()
    for sentence in re.split(r"(?<=[.!?])\s+|\n+", article):
        if "가격" not in sentence or "내년" not in sentence:
            continue
        match = re.search(
            r"내년.{0,45}?(?:오를|오른 뒤|상승한 뒤).{0,75}?(20\d{2}년)(?:에는|에|은|까지)?"
            r".{0,24}?올해(?:\([^)]{1,20}\))?보다 (?:낮|떨어|하락)", sentence,
        )
        if match:
            years.add(match[1])
    return years


class Evidence(NamedTuple):
    paragraph: int
    sentence: int
    text: str


class LetterPlan(NamedTuple):
    topic: str
    summary: Evidence
    lead: Evidence
    body: Evidence


# 각 행은 요약, 도입, 첫 본문에 필요한 단서다. 단서가 부족하면 억지로 채우지 않는다.
_ROLES = {
    "가격 전망": (
        (r"매출.{0,60}(?:증가|늘|상승|성장)", "매출 등 결과와 전망 주체만. 가격 수치는 리드에 남긴다"),
        (r"내년.{0,48}(?:오를|오른 뒤|상승한 뒤).{0,80}20\d{2}년", "내년 상승 후 하락. 같은 기준의 비교값과 단위를 시점별로 나눈다"),
        (r"(?:판매량|물량).{0,15}(?:늘|증가)", "물량 변화가 어떤 영향을 주는지 원문 범위에서 설명한다"),
    ),
    "개정안": (
        (r"제안|발의|입법예고|입법 예고", "누가 어떤 조치를 제안했는지와 진행 단계"),
        (r"(?:개정안|규칙|법안).{0,140}(?:허용|제한|이내)", "개정안대로라면 달라질 조건을 한 문장에 하나씩. 날짜와 긴 법령명은 뒤로"),
        (r"우려|반발|환영|축소될|주장했", "영향받는 당사자의 반응과 그 근거"),
    ),
    "혜택": (
        (r"경쟁|유치|확보|이탈", "혜택을 내건 배경"),
        (r"면제.{0,48}(?:부과|별도|제외|부담)", "대상과 면제 뒤에도 내는 비용. 같은 문단의 최초 개설 등 자격 조건도 보존"),
        (r"면제", "추가 면제 조건과 기간. 비대면 여부와 한도 보존"),
    ),
    "발표": (
        (r"추진|강행|방침", "추진 주체와 입장"),
        (r"(?:심의|의결|절차).{0,70}발표", "누구에게 무슨 일이 생기는지 발표 예정일과 절차"),
        (r"지원 방안|정착 지원|인센티브|지원책", "실제 지원 대상과 검토·예고 범위"),
    ),
}


def _evidence(article: str) -> list[Evidence]:
    excluded = side_topics(article)
    result = []
    paragraphs = _paragraphs(article)
    for number, text in enumerate(paragraphs, 1):
        if number in excluded:
            continue
        # 닫히지 않은 큰따옴표가 있으면 그 문단을 자르지 않는다.
        start = 0
        sentences = []
        quoted = False
        for match in re.finditer(r'[“”"]|[.!?](?=\s)', text):
            if match[0] in '“”"':
                quoted = not quoted
            elif not quoted:
                sentences.append(text[start:match.end()].strip())
                start = match.end()
        sentences.append(text[start:].strip())
        for index, sentence in enumerate([text] if quoted else sentences, 1):
            result.append(Evidence(number, index, sentence))
    return result


def plan_letter(source: str) -> LetterPlan | None:
    article = source_text(source)
    if has_denial(article) or commissioned_by_paper(article):
        return None
    opening = article.strip()[:450]
    if price_turn_years(article):
        topic = "가격 전망"
    elif re.search(r"수수료|지원금|쿠폰|할인|혜택", opening):
        topic = "혜택"
    elif re.search(r"연기됐|늦춰|미뤄|순연|앞당겨", opening):
        return None
    elif re.search(r"개정안|시행규칙|제도화", opening):
        topic = "개정안"
    elif "발표" in opening:
        topic = "발표"
    else:
        return None
    candidates = _evidence(article)
    chosen = []
    used = set()
    for pattern, _ in _ROLES[topic]:
        for ref in candidates:
            key = re.sub(r"\W", "", ref.text)
            if key in used or not re.search(pattern, ref.text):
                continue
            if topic == "가격 전망" and chosen and ref.paragraph != chosen[0].paragraph:
                continue
            if topic == "혜택" and len(chosen) == 2 and ref.paragraph <= chosen[1].paragraph:
                continue
            chosen.append(ref)
            used.add(key)
            break
        else:
            return None
    return LetterPlan(topic, *chosen)


_FLOW = {
    "가격 전망": (
        "요약은 전망 주체와 매출의 방향만. 가격 경로를 언급하면 내년 상승 후 하락의 순서를 지키되 숫자는 뺀다. "
        "도입은 전망 기관과 내년 단가 상승으로 시작한다. 다음 문장에서 같은 단위로 이후 단가와 올해 수치를 비교한다. "
        "첫 본문은 판매량이 매출을 뒷받침하는 이유부터 시작해 매출 전망액을 밝힌다. 단가 경로는 다시 설명하지 않는다. "
        "기준이 모호한 영업이익 백분율은 생략한다. 현물가와 계약가를 구분한다. 계약 기간이 길어도 가격 고정으로 단정하지 않는다. "
        "마지막은 실제 사용처에서 제품이 필요한 이유와 수요 전망으로 잇는다."
    ),
    "개정안": (
        "요약은 제안 주체와 제안 내용 한 문장으로 끝낸다. 제안일이 불명확하면 날짜는 빼고, 공개일은 본문에서 발언에만 붙인다. "
        "도입은 개정안의 조건을 당사자 관점에서 한 문장에 하나씩 쓴다. 적용을 가정한다. [리드] 마지막 연결 문장까지 조건만 쓴다. 회의 제안이나 조율은 요약에만 두고 도입에서 바꿔 말하지 않는다. "
        "첫 본문은 그 조건을 다시 풀지 말고 영향을 받는 당사자의 이름과 그들이 주장하는 결과부터 쓴다. "
        "마지막은 조치의 진행 단계를 보여 주는 실제 발언에서 멈춘다. 투표도 개정안임을 명시한다."
    ),
    "혜택": (
        "요약은 고객 유치 경쟁의 배경만. 도입은 한 업체의 실제 고객 조건과 기간, 면제 뒤 내는 비용까지 쓴다. "
        "첫 본문 첫 문장은 다른 업체의 이름과 다른 조건으로 바로 시작한다. 도입의 업체 사례는 반복하지 않는다. "
        "각 업체의 비대면·최초·휴면 등 자격과 최대 한도, 기간 차이를 분리한다. 서로 다른 업체의 조건을 연장으로 쓰지 않는다. "
        "마지막은 배경을 뒷받침할 시장 통계와 기준일에서 끝낸다."
    ),
    "발표": (
        "요약은 추진 주체가 어떤 정책을 왜 추진하려는지 원문에 있는 입장 한 문장으로 끝낸다. 발표 예고와 날짜는 요약에서 뺀다. 도입에는 발표 예정일과 발표 대상, 그 전에 필요한 절차만 둔다. [리드] 마지막 연결 문장에도 추진 의지를 되풀이하지 않는다. "
        "첫 본문은 실제 이해관계자의 반응이나 요구부터 쓴다. 발표 일정을 같은 내용의 인용문으로 되풀이하지 않는다. "
        "거론된 대상과 확정된 대상을 구별한다. 마지막은 발표 이후 적용할 지원 조건과 검토 단계로 좁힌다."
    ),
}


def flow_note(source: str) -> str:
    plan = plan_letter(source)
    if not plan:
        return ""
    return (
        "요약·도입·첫 본문에 서로 다른 사실을 배정한다. 앞 문장의 주체나 조건만 짧게 받아 다음 사실로 잇는다. "
        + _FLOW[plan.topic]
        + " 원문에 없는 단계는 생략한다. 출처·반박·한정어는 반복돼도 지킨다. 직접 인용은 바꾸지 않는다."
    )


def _plan_note(plan: LetterPlan) -> str:
    lines = ["원문 본문 기준 편집안. 머리말과 빈 줄은 제외한다. 위치는 출력하지 않는다. "
             "각 문장의 앞뒤에서 주체·시점·조건을 확인하고 같은 수치나 사례는 한 곳에서만 설명한다."]
    for label, ref, (_, role) in zip(("요약", "리드", "첫 본문"), plan[1:], _ROLES[plan.topic]):
        lines.append(f"{label} — {ref.paragraph}문단 {ref.sentence}문장({ref.text[:18]}…) · {role}")
    return "\n".join(lines)


def editing_note(source: str, *, use_plan: bool = False, local_edit: bool = False) -> str:
    article = source_text(source)
    # 반박·의뢰는 원문 전체에서 찾되, 뒤에 붙은 별개 안건이 도입을 결정하지 않게 한다.
    opening = article.strip()[:450]
    plan = plan_letter(source) if use_plan else None
    flow = flow_note(source) if local_edit and not plan else ""
    if flow:
        angle = flow
    elif plan:
        angle = _plan_note(plan)
    elif has_denial(article):
        angle = "누가 무엇을 부인했나? 보도와 반박을 리드와 요약에서 각각 출처와 함께 붙여 쓴다. 부인한 범위와 남은 쟁점을 구분한다."
    elif commissioned_by_paper(article):
        angle = "누구를 어떻게 조사했나? 서울경제가 어느 기관에 의뢰했는지 리드나 본문에 밝힌다. 표본·기간·추정 여부와 비교 대상의 차이를 보여 준다."
    elif re.search(r"수수료|지원금|쿠폰|할인|혜택", opening) and re.search(r"면제|부과|지급|할인", article):
        angle = "누구에게 어떻게 적용되나? 요약은 시장 배경과 경쟁 양상만 쓴다. 첫 문장은 실제 업체명과 고객 조건, 면제 뒤에도 내는 비용이나 혜택의 한도로 시작한다. 비교할 때 각 업체의 대상·면제 범위와 기간을 따로 밝힌다. 서로 다른 업체의 기간 차이를 한 업체가 연장한 것처럼 쓰지 않는다. 시장 통계는 배경으로 뒤에 둔다."
    elif re.search(r"연기됐|늦춰|미뤄|순연|앞당겨", opening):
        angle = "어느 일정이 바뀌었나? 같은 대상의 종전 일정과 새 일정을 붙여 보여 준다. 착공과 준공, 계획과 확정을 구분한다."
    elif re.search(r"개정안|시행규칙|제도화", opening) and re.search(r"허용|제한|이내", article):
        angle = "개정안이 적용되면 당사자에게 어떤 조건이 생기나? 요약에는 제안 주체와 진행 단계를 쓴다. 리드는 ‘개정안대로라면’처럼 전제를 짧게 쓰고 제한 하나로 첫 문장을 끝낸다. 두 번째 조건은 다음 문장에 둔다. 제도화 날짜와 정식 법령명은 본문으로 옮긴다. 투표도 개정안의 적용을 가정해 쓴다. 회의 제안이나 발언 경위는 그 뒤에 둔다."
    elif re.search(r"적용 대상|대상으로|이내|허용|제한|시행규칙|면제", opening):
        angle = "누구에게 어떻게 적용되나? 실제 대상과 적용 조건을 먼저 보여 주고 예외나 비용이 있으면 이어 쓴다. 제안과 시행을 구분한다."
    elif len(re.findall(r"\d+(?:\.\d+)?\s*(?:%|억 원|조 원|달러|GW)", article)) >= 2:
        angle = "무엇과 비교할 때 의미가 있나? 첫 문장에는 서로 다르게 움직이는 지표나 가장 큰 변화 하나만 제시한다. 같은 기준의 비교값에 단위와 전망 주체를 밝히고, 요약에서 결과를 제시했으면 리드는 그 이유부터 쓴다. 소제목에 비교한 지표 이름을 그대로 쓴다. 원문에 없는 인과는 만들지 않는다."
    else:
        angle = "무슨 일이 벌어졌나? 요약에는 추진 주체와 현재 단계를, 첫 문장에는 누구에게 무슨 일이 생기는지 구체적 일정이나 지원 내용으로 쓴다. 회의 이름과 장소, 직함과 긴 인용은 뒤로 보낸다. 예정된 발표와 이미 내린 결정을 구분한다."
    if not plan and not flow and price_turn_years(article):
        angle += (
            "\n가격 전망은 시점별로 나눈다. 리드 첫 문장은 전망 기관과 내년 가격 상승만, "
            "둘째 문장은 이후 가격과 올해 대비 차이를 쓴다. 요약에는 가격 수치 없이 ‘내년 상승 후 하락’의 방향과 결과만 쓴다. "
            "마지막 연도까지 계속 하락한다고 쓰지 않는다."
        )
    extra = side_topics(article)
    if extra:
        numbers = ", ".join(f"{i}번({line[:24]}…)" for i, line in list(extra.items())[:3])
        angle += (
            f"\n원문 본문 {numbers} 문단(머리말과 빈 줄 제외)은 별개 안건 후보이다. "
            "제목의 사건을 설명하는 데 꼭 필요한 사실·반론·조건만 남긴다. 나머지 안건은 소제목·결말·투표에서 뺀다. "
            "첫 문단의 주제만 다루고 소제목 한두 개에서 끝낸다. 확인되지 않았다는 마무리는 쓰지 않는다."
        )
    return (
        "\n[이번 기사 편집 방향 — 내부 참고용, 앞선 구성 지침보다 우선]\n"
        + angle + "\n질문이나 편집 지시는 출력하지 않는다. 원문 근거가 없는 요소는 생략한다. "
        "마지막 새 사실이나 온전한 인용에서 끝낸다. ‘다음 확인할 지표는’ 같은 고정 결말, "
        "같은 내용의 재요약, 근거 없는 확인 시점 예측을 붙이지 않는다."
    )


def normalize_letter(raw: str, source: str) -> str:
    """자료 날짜, 요약 줄바꿈, 용어 뒤에 잘못 붙은 투표 위치를 정리한다."""
    from datetime import date

    # 본문 파서는 용어에서 종료한다. 질문과 보기 한 줄이 뚜렷한 경우만 이동한다.
    glossary = re.search(r"^\[용어\]", raw, re.M)
    polls = list(re.finditer(r"^◾ *투표[^\n]*", raw, re.M))
    if glossary and len(polls) == 1 and polls[0].start() > glossary.start():
        start = polls[0].start()
        choices = re.match(r"\n[ \t]*①[^\n]*②[^\n]*③[^\n]*", raw[polls[0].end():])
        if choices:
            end = polls[0].end() + choices.end()
            marker = re.search(r"^[-–—]{1,3} *자료 *[:：]", raw[:glossary.start()], re.M)
            pos = marker.start() if marker else glossary.start()
            raw = raw[:pos] + raw[start:end] + "\n\n" + raw[pos:start] + raw[end:]

    header = re.match(r"^\[원문 보도일 \(사건일과 구분\)\] (\d{4}-\d{2}-\d{2}) *$", source, re.M)
    if header:
        try:
            day = date.fromisoformat(header[1])
        except ValueError:
            pass
        else:
            raw = re.sub(
                r"^([-–—]{1,3} *자료 *[:：] *서울경제(?:신문)?\()\d{4}년 *\d{1,2}월 *\d{1,2}일\)",
                lambda m: f"{m[1]}{day.year}년 {day.month}월 {day.day}일)", raw, flags=re.M,
            )
    pair = re.search(r"^\[핵심 요약\] *\n- ([^\n]+[.!?]) *\n- ([^\n]+[.!?]) *(?=\s*(?:\[|\x60{3}|\Z))", raw, re.M)
    if pair and not any(re.search(r"[.!?]\s+", s) for s in pair.groups()):
        raw = raw[:pair.start()] + f"[핵심 요약]\n- {pair[1]} {pair[2]}" + raw[pair.end():]
    return raw


def quote_problems(raw: str, article: str) -> list[str]:
    """큰따옴표 안을 이어 붙이거나 바꿔 쓴 긴 발언을 검출한다."""
    def quotes(text):
        # 발언 안의 작은따옴표 모양만 통일한다. 삭제나 단어 교체는 여전히 불일치다.
        marks = str.maketrans({"‘": "'", "’": "'"})
        return [re.sub(r"\s+", "", m[1].translate(marks)) for m in re.finditer(r'[“"]([^“”"]+)[”"]', text)]

    originals = quotes(article)
    for q in quotes(raw):
        if len(q) >= 12 and not any(q in original for original in originals):
            return [f"원문 직접 인용과 불일치({q[:24]}) — 원문 발언을 그대로 쓰거나 따옴표 없이 간접화법으로 바꾼다"]
    return []
