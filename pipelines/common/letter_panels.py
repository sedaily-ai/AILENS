"""원고 작성 전 근거 선정, 작성 후 본문 대조. 숫자·도표 자료는 취재 원문에서 가져온다."""
import hashlib
import json
import re
from dataclasses import dataclass

from claim_guard import original_article


@dataclass(frozen=True)
class Plan:
    kind: str
    question: str
    terms: tuple[str, ...]
    rows: tuple[tuple[str, str], ...] = ()
    slot: str = "intro"


_VALUE = r"(?:[1-9]\d{0,2}(?:,\d{3}){1,4}|[1-9]\d{0,14}|0)(?:\.\d{1,6})?"
_PERIOD = re.compile(
    r"올해(?: 들어)? (1[0-2]|[1-9])월까지 [^.\n]{0,65}?"
    r"(투자 유치액|투자액|매출액|수출액|영업이익|거래액)(?:은|는|이|가) "
    rf"({_VALUE})(억 원|조 원|만 원|억 달러)(?:이다|으로|을|에|로|이었다|이었다고)"
    r"[^\n]{0,32}?지난해 연간 (투자액|투자 유치액|매출액|수출액|영업이익|거래액)[ (]"
    rf"({_VALUE})\4(?=[)이가은는을를])"
)
_BUDGET = re.compile(rf"올해보다 ({_VALUE})(조 원|억 원) 늘어난 ({_VALUE})\2(?:의 재정|의 예산|을 투입|을 배정)")
_RATE = rf"({_VALUE}%)(?![\d포~∼]| *이[상하]| *미만)"
_GROWTH = re.compile(r"내년 (?:우리 경제 )?성장률[을은] " + _RATE +
                     r"로 (?:제시|전망|예측)했다\. 올해 [^.]{0,24}성장률 (?:전망치인 |예상치인 )" + _RATE + r"보다")
_INFLATION = re.compile(r"소비자물가 상승률은 " + _RATE + r"로 올해\(" + _RATE + r"\)보다")
_SHAPES = re.compile(r"(?:원형|둥근) 웨이퍼 대신 사각(?:형)? 패널[^.!?]{0,50}가장자리[^.!?]{0,25}줄어")


_STATUS = re.compile(
    rf"(생산라인|생산 라인|공장|매장|지점) ({_VALUE})개를 운영 중"
    r"[^.!?]{0,90}(?:\. [^.!?]{0,80}){0,2}?(?:이 |해당 |향후 )\1[을를] "
    rf"({_VALUE})개까지 늘리는 방안[을도]? 검토"
)

_DATE = r"((?:19|20)\d{2}년 (?:1[0-2]|[1-9])월)"
_DELAY = re.compile(_DATE + r"을 목표로 잡았던 ‘([^’\n]{2,32})’의 준공 예정 시점이 " +
                    _DATE + r"로 [0-9]+년 연기됐다")
_LIMITS = re.compile(rf"([가-힣A-Za-z]{{2,18}}) 연계 상품은 최대 ({_VALUE}배), "
                     rf"([가-힣A-Za-z]{{2,18}}) 연계 상품은 최대 ({_VALUE}배)의 레버리지 거래가 가능")


def _has(text, terms):
    return all(t in text for t in terms)


def _amount(text):
    return float(text.replace(",", ""))


def _source(article: str) -> str:
    # 제목의 반올림, 팩트시트의 재계산, 관련 기사 인용은 수치의 근거로 쓰지 않는다.
    return re.sub(r"^\[원문 [^\n]*\n?", "", original_article(article), flags=re.M)[:30000]


def plans(article: str) -> list[Plan]:
    source = _source(article)
    result = []
    match = _PERIOD.search(source)
    if match and match[2].replace(" 유치", "") == match[5].replace(" 유치", ""):
        month, metric, current, unit, _, previous = match.groups()
        if _amount(current) > 0 and _amount(previous) > 0 and month != "12":
            result.append(Plan("amounts", metric + " · 집계 기간별 비교",
                               (metric.replace(" 유치액", ""), "지난해", month+"월", previous+unit, current+unit),
                               (("지난해 연간", previous+unit), ("올해 1~"+month+"월", current+unit))))
    growth, prices = _GROWTH.search(source), _INFLATION.search(source)
    if growth and prices and "전망" in source:
        result.append(Plan("outlook", "올해와 내년의 경제 전망",
                           ("올해", "내년", "성장률", "소비자물가", *growth.groups(), *prices.groups()),
                           (("성장률", growth[2]), ("성장률", growth[1]),
                            ("소비자물가 상승률", prices[2]), ("소비자물가 상승률", prices[1]))))
    budget = _BUDGET.search(source)
    if budget and _amount(budget[3]) >= _amount(budget[1]) > 0 and "내년" in source[max(0, budget.start()-160):budget.start()]:
        delta, unit, total = budget.groups()
        result.append(Plan("budget", "내년 투입 계획", ("올해보다", delta+unit, total+unit),
                           (("총액", total+unit), ("올해보다 증가", delta+unit)), "body"))
    if _SHAPES.search(source) and "칩" in source:
        result.append(Plan("wafer", "칩을 배치하면 가장자리에 어떤 차이가 날까?",
                           ("칩", "웨이퍼", "패널", "가장자리")))
    if _has(source, ("전월세", "물량", "월세화", "가격", "별개")):
        result.append(Plan("rent", "전월세를 볼 때 구분할 세 가지", ("전월세", "물량", "가격", "월세화")))
    # 운영 중인 수량과 검토 중인 상한을 분리한다. 검토안을 확정 수량으로 환산하지 않는다.
    status = _STATUS.search(source)
    if status and not re.search(r"철회|취소|않|아니", source[status.start():status.end()+12]) and _amount(status[2]) < _amount(status[3]):
        subject, current, limit = status.groups()
        result.append(Plan("status", subject + " 운영과 증설 검토안",
                           (subject, current+"개", limit+"개까지", "검토"),
                           (("운영 중", current+"개"), ("검토 중인 상한", limit+"개")), "body"))
    if _has(source, ("드론", "공항", "재밍", "조종 신호", "GPS", "넓은 주파수대역", "휴대폰", "먹통")):
        result.append(Plan("signal", "전파 교란이 주변 통신에도 영향을 주는 원리",
                           ("드론", "공항", "재밍", "GPS", "조종", "교란", "휴대")))
    if _has(source, ("대학도시", "캠퍼스", "기업", "연구소", "주거시설", "구상")):
        result.append(Plan("campus", "대학도시에서 어떤 공간을 함께 두려는가?",
                           ("대학도시", "캠퍼스", "기업", "연구소", "주거시설", "구상")))
    delay = _DELAY.search(source)
    if delay:
        before, subject, after = delay.groups()
        result.append(Plan("schedule", subject + " 준공 목표", (subject, "준공", before, after),
                           (("이전 목표", before), ("변경 목표", after))))
    limits = _LIMITS.search(source)
    if limits and limits[1] != limits[3] and "무기한 선물" in source:
        first, x, second, y = limits.groups()
        result.append(Plan("limits", "연계 상품별 최대 레버리지",
                           ("무기한 선물", first+" 연계 상품은 최대 "+x, second+" 연계 상품은 최대 "+y),
                           ((first, x), (second, y))))
    return result


def planning_note(article: str) -> str:
    options = plans(article)
    lines = ["\n[본문 시각 편집 계획 · 독자에게 출력하지 않는다]",
             "기존 제목·리드·요약·투표 형식을 유지한다. 제목에 답할 비교·변화·작동 원리를 먼저 고른다. 그림이 답할 질문은 도입에서 소개하고 "
             "해당 본문에서 근거를 설명한다. 글만 읽어도 이해되게 쓰고 표를 문장으로 재나열하지 않는다.",
             "비교 기간이 다르면 각각 표시하고 전년 동기와 구별한다. 전망과 실적, 계획과 확정을 구별한다."]
    for plan in options:
        lines.append(f"- {plan.question} — 근거 단서 {', '.join(plan.terms)}. 같은 주제를 다룰 때만 반영한다.")
    lines.append('다른 주제에서 같은 기준의 대상별 수치가 여럿이면 LENS_VISUALS 첫 후보로 '
                 '{"kind":"overview","subject":"원문의 공통 지표명","items":["집단명 25%","다른집단명 5%"]} 형식을 사용한다. '
                 '예시 수치는 출력 금지. 각 항목은 대상·수치·단위를 포함한 원문의 연속 구절이고 원고에도 그대로 쓴다. '
                 '항목은 2~4개로 공통 지표명 바로 뒤에 쉼표로 나열한 한 문장에서 고른다. 지표명은 리드에 그대로 써야 한다. '
                 '증감률·추정·부인·한도·범위·서로 다른 단위와 분모는 제외한다. '
                 "근거 문장과 본문을 각각 확인한다. 발언을 통계로 바꾸지 않는다.")
    return "\n".join(lines)


def _grounded(text: str, term: str) -> bool:
    if term == "월세화":
        return "월세화" in text or bool(re.search(r"전세.{0,9}월세로 (?:바뀌|전환)", text))
    if not term[0].isdigit():
        return term in text
    return bool(re.search(r"(?<![\d.,+~∼−-])" + re.escape(term) + r"(?![\d포~∼]| *(?:이상|이하|미만|초과))", text))


def _relations_match(plan, prose):
    """값이 모두 있어도 기준 기간과 값이 뒤바뀌면 표시하지 않는다."""
    def linked(label, value):
        return any(re.search(label + r"[^.!?\d]{0,56}" + re.escape(value), p) and
                   not re.search(r"부인|정정|아니|철회|취소", p) for p in prose)

    values = [value for _, value in plan.rows]
    if plan.kind == "schedule":
        lead = prose[0]
        return (_has(lead, plan.terms) and lead.index(values[0]) < lead.index(values[1])
                and not re.search(r"철회|아니|않|취소", lead))
    if plan.kind == "limits":
        return any(", ".join(plan.terms[1:]) in p and "레버리지" in p and not re.search(r"아니|않|취소", p)
                   for p in prose)
    if plan.kind == "amounts":
        return (linked("지난해 연간", values[0]) and
                linked(r"올해(?: 들어)? (?:1~)?" + plan.terms[2] + "(?:까지)?", values[1]))
    if plan.kind == "budget":
        return linked("올해보다", values[1]) and linked(re.escape(values[1]) + " 늘어난", values[0])
    if plan.kind == "status":
        return any((m := _STATUS.search(p)) and m.groups() == (plan.terms[0], values[0][:-1], values[1][:-1])
                   and not re.search(r"않|아니|철회|취소", p) for p in prose)
    if plan.kind == "outlook":
        for label, now, later in (("성장률", *values[:2]), ("소비자물가", *values[2:])):
            pair = re.escape(now) + r"(?:보다 [\d.]+%포인트 (?:높은|낮은) |에서 내년 )" + re.escape(later)
            reverse = (r"내년 " + label + r"[^.!?\d]{0,10}" + re.escape(later)
                       + r"[^.!?\d]{0,16}\. 올해 (?:전망치 )?" + re.escape(now) + "보다")
            if any(re.search(reverse, p) for p in prose):
                continue
            if not any(re.search(r"(?<!경상)" + label + r"[^.!?\d]{0,12}올해 [^.!?\d]{0,10}" + pair, p)
                       for p in prose):
                return False
    return True


# 설명에 꼭 필요한 조건을 단위·한정어까지 양쪽에서 같은 구절로 확인한다.
# 본문이 없어도 의미가 통하는 구절만 허용한다.
_CONDITIONS = (
    ("대상", r"(?:신규|기존|최초) (?:[가-힣A-Za-z]+ ){0,3}(?:고객|신청자|가입자|이용자)"),
    ("장소", r"[가-힣]{2,8} 주소지와 같은 (?:시·도|시·군·구) 내 [가-힣]{2,8}에서만"),
    ("한도", r"(?:최대 |최소 )?\d{1,3}(?:일|주|개월|년|회|시간) (?:이내|이상|이하|미만)"),
    ("기간", r"(?:[가-힣]{2,8} )?(?:개설|신청|등록|가입|접수|결제) (?:이후|후) \d{1,3}(?:일|개월|년)간"),
    ("기한", r"(?:올해 |내년 |이달 |다음 달 )?(?:연말|월말|분기 말|\d{1,2}월 \d{1,2}일)까지"),
    ("절차", r"[가-힣]{2,16}(?:위원회|협의회|이사회|총회) (?:심의·의결|심의|의결|승인)"),
    ("시점", r"(?:오는|내달|이달) (?:\d{1,2}월 )?\d{1,2}일"),
)


def _conditions(source, lead):
    # 한 주체의 조건만 묶는다. 반론·변경과 비교가 섞인 리드는 제외한다.
    if re.search(r"철회|아니|취소|부인|정정|비교|반면|달리|하지만|아직|미정|연기|제외|않|[“”\"]", lead):
        return
    rows = []
    for label, pattern in _CONDITIONS:
        hits = list(re.finditer(r"(?<![가-힣A-Za-z0-9.,+~∼-])" + pattern, lead))
        if len(hits) != 1:
            continue
        hit = hits[0]
        phrase = hit[0]
        if re.search(r"(?:약|최대|최소|매년|이르면|늦어도) $", lead[:hit.start()]):
            continue
        if not re.search(r"(?<![가-힣A-Za-z0-9.,+~∼-])" + re.escape(phrase), source):
            continue
        rows.append([label, phrase])
    if not 2 <= len(rows) <= 4:
        return
    labels = {row[0] for row in rows}
    if {"절차", "시점"} == labels and "발표" in lead and "발표" in source and "예정" in lead:
        if not re.search(re.escape(rows[1][1]) + r"[^.!?]{0,45}발표", source) or not re.search(
                re.escape(rows[1][1]) + r"[^.!?]{0,60}발표", lead):
            return
        title = "발표 전 절차와 발표 예정일"
    elif {"장소", "한도"} <= labels <= {"장소", "한도", "시점"} and "개정안" in lead and "개정안" in source:
        rows = rows[:2]
        # 숫자만 떼면 적용 대상이 사라지므로 한도 앞의 명사를 함께 가져온다.
        term = re.search(r"([가-힣]{2,8} 기간)(?:도|은|이)? " + re.escape(rows[1][1]), lead)
        if not term or not re.search(re.escape(term[1]) + r"(?:도|은|이| 또한)? " + re.escape(rows[1][1]), source):
            return
        rows[1][0] = term[1]
        title = "개정안의 적용 조건"
    elif {"기간", "대상"} <= labels <= {"기간", "대상", "기한"} and "혜택" in lead and "혜택" in source:
        if len(re.findall(r"[가-힣A-Za-z]+(?:증권|은행|카드)(?:은|는|이|가) ", lead)) > 1:
            return
        title = "혜택 대상과 적용 기간"
        if "기한" in labels:
            if "연장" not in lead or "연장" not in source:
                return
            rows[-1][0] = "연장 기한"
    else:
        return
    # 원문에서도 선택 구절들이 한 문맥 안에 있어야 한다.
    positions = [source.index(value) for _, value in rows]
    if max(positions) - min(positions) > 240:
        return
    return dict(kind="conditions", slot="intro", title=title, anchor=lead, rows=rows)


def build_panels(article: str, paragraphs: list[str], candidates=()) -> list[dict]:
    prose = []
    for p in paragraphs:
        if p.startswith(("◾", "##")) and "투표" in p:
            break
        if not p.startswith(("◾", "##")):
            prose.append(p)
    if not prose or prose[0] != paragraphs[0] or paragraphs.count(prose[0]) != 1:
        return []
    selected = []
    for plan in plans(article):
        if any(v["slot"] == plan.slot for v in selected):
            continue
        if not all(any(_grounded(p, t) for p in prose) for t in plan.terms):
            continue
        topics = ("경제", "물가", "성장률") if plan.kind == "outlook" else tuple(
            t for t in plan.terms if not t[0].isdigit() and t not in ("올해", "내년", "지난해"))
        if plan.slot == "intro" and not any(t in prose[0] for t in topics):
            continue
        anchor = prose[0] if plan.slot == "intro" else next(
            (p for p in prose[1:] if all(_grounded(p, t) for t in plan.terms)), None)
        if not anchor or paragraphs.count(anchor) != 1:
            continue
        if not _relations_match(plan, prose if plan.slot == "intro" else [anchor]):
            continue
        selected.append(dict(kind=plan.kind, anchor=anchor, slot=plan.slot,
                             title=plan.question, rows=[list(pair) for pair in plan.rows]))
    if not any(p["slot"] == "intro" for p in selected):
        source = _source(article)
        first = _overview(candidates, source, prose) or _conditions(source, prose[0])
        if first:
            selected.insert(0, first)
    return selected


_PAIR = re.compile(rf"([가-힣A-Za-z][가-힣A-Za-z ]{{1,22}}) ({_VALUE})(%|억 원|만 원|조 원|명|건|개|억 달러)")
_UNSAFE = re.compile(r"최[소대]|증가|감소|상승|하락|추정|예상|전망|부인|반박|약 |이상|이하|미만|초과|아니|않|포인트|[~∼“”\"+-]")


def _overview(candidates, source, prose):
    """LLM이 고른 순서·숫자를 새로 조합하지 않고 동일 지표 병렬 열거만 허용한다."""
    for obj in candidates[:2]:
        if not isinstance(obj, dict) or obj.get("kind") != "overview":
            continue
        subject, items = obj.get("subject"), obj.get("items")
        if not isinstance(subject, str) or not re.fullmatch(r"[가-힣A-Za-z ]{2,24}", subject) or not subject.strip() or subject not in prose[0]:
            continue
        if not isinstance(items, list) or not 2 <= len(items) <= 4 or not all(isinstance(i, str) and len(i) <= 50 for i in items):
            continue
        parts = [_PAIR.fullmatch(i) for i in items]
        if not all(parts) or len(set(m[1] for m in parts)) != len(items) or len(set(m[3] for m in parts)) != 1:
            continue
        if any(_amount(m[2]) <= 0 or (m[3] == "%" and _amount(m[2]) > 100) for m in parts):
            continue
        # 수치의 순서와 범위뿐 아니라 공통 지표가 같은 원문 문장에 있는지 대조한다.
        def evidence(text):
            series = r"(?:, |·| 및 |와 |과 )".join(map(re.escape, items))
            pattern = (r"(?<![가-힣A-Za-z0-9])" + re.escape(subject) + r"(?:은|는|이|가|:)? "
                       + series + r"(?=[ .,。]|$|이다|였다|입니다|로 |였다가)")
            return any(re.search(pattern, sentence) and not _UNSAFE.search(sentence)
                       for sentence in re.split(r"(?<=[.!?])\s+|\n+", text))
        if not evidence(source) or not any(evidence(p) for p in prose):
            continue
        return dict(kind="amounts", slot="intro", title=subject, anchor=prose[0],
                    rows=[[m[1], m[2]+m[3]] for m in parts])


def panel_fields(candidates, article, paragraphs, legacy):
    """문단 정정 시 전체 패널 무효화. 기존 도표와 같은 내용은 한 번만 표시."""
    return with_panels(build_panels(article, paragraphs, candidates), paragraphs, legacy)


def with_panels(panels, paragraphs, legacy):
    if not panels:
        return legacy
    digest = hashlib.sha256(json.dumps(paragraphs, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()
    fields = {"panels": panels, "panel_digest": digest}
    kinds = {p["kind"] for p in panels}
    anchors = {p["anchor"] for p in panels}
    seen = [row[1] for p in panels for row in p["rows"]]
    keep = []
    for v in legacy.get("visuals", []):
        if v["anchor"] in anchors or any(value in item for item in v["items"] for value in seen):
            continue
        if "wafer" in kinds and any("웨이퍼" in item for item in v["items"]):
            continue
        keep.append(v)
    if keep:
        fields["visuals"] = keep[:3-len(panels)]
    return fields
