"""본문과 원문에 함께 있는 짧은 구절만 시각화한다. 별도 추론이나 생성 HTML은 없다."""
import json
import re

from claim_guard import original_article

# CMS에서 받은 지침과 파일 폴백 양쪽에 같은 출력 계약을 적용한다.
GUIDE = """
[레터 편집 추가 규칙 — 앞 지침과 충돌하면 이 규칙 우선]
개인 기자명과 편집팀 서명은 제외하고 매체명과 단독 여부를 남긴다. 제목과 요약에도 추정·이르면 등 한정어를 보존한다.
[핵심 요약]은 불릿 한 줄에 핵심 사실 1~2문장. 반박이 있으면 리드와 요약에서 양측의 입장을 출처와 함께 구분한다.
제목은 명사로 끝낸다. 본문과 요약의 서술은 직접 인용을 빼고 존댓말 보도체(했습니다, 입니다)로 쓴다. 횟수는 원문에 없으면 세어서 넣지 않는다. ‘~인 셈입니다’, ‘관건입니다’, ‘확인할 필요가 있습니다’ 같은 결론을 붙이지 않는다.
서로 다른 수치의 관계를 쓸 때 분모와 비율을 생략하지 않는다. 요약은 반드시 불릿 하나로 끝낸다.
모바일에서 한 단락에는 한 가지 사실과 근거만 쓴다. 미확인 사항 나열과 반복 결론은 생략한다.
자료·요약·용어·FACT_IDS 등 기존 출력을 모두 마친 뒤 마지막 줄에만 LENS_VISUALS: 뒤에 JSON 배열을 쓴다.
한 기사 0~2개. 필요 없으면 LENS_VISUALS: [] 로 끝낸다. 코드 펜스 금지.
형식 LENS_VISUALS: [{"kind":"metric","items":["대상과 수치가 함께 있는 구절"]}]
각 items는 같은 본문 소제목 아래 한 문단과 취재 원문 양쪽에 그대로 있는 짧은 연속 구절이다.
문장 전체를 옮기지 말고 대상과 단위가 붙은 짧은 구절로 고른다. 특히 “이다/입니다” 같은 종결 어미를 뺀다. 각 구절은 3~60자. 원문과 본문에 등장하는 순서대로 서로 겹치지 않게 쓴다. 제목·리드·투표·팩트시트 제외.
수식어, 부호, 단위, 주체, 비교 기준을 자르거나 수치를 계산하지 않는다. 본문을 그림에 맞춰 복사하지 않는다.
metric은 대상과 맨 끝 핵심 수치 1개(단위로 끝냄), bars는 동일 기준의 집단별 비율 2~4개(각 구절은 %로 끝남, 증감률 제외),
timeline은 연도와 사건 2~4개(시간순), compare는 대조되는 두 사실, steps는 순서가 명시된 절차 2~4개.
한 소제목당 최대 하나. 논쟁 중인 주장이나 부정문을 잘라내지 말고, 맞는 근거가 없으면 생략한다.
"""

_COUNTS = {"metric": (1, 1), "bars": (2, 4), "timeline": (2, 4), "compare": (2, 2), "steps": (2, 4)}
_MARKER = re.compile(r'(?im)^[ \t]*(?:```(?:json)?\s*)?(?:\[?LENS_VISUALS\]?\s*[:：]?|(?=\[\s*\{\s*"(?:kind|items)"))')
_NUMBER = re.compile(r'(?<![\d.,+−-])(?:약 |최대 |최소 )?\d+(?:,\d{3})*(?:\.\d+)?(?:%|배|조 *원|억 *원|만 *원|명|건|개|GW|년)$')
_BAR = re.compile(r'[^\d+~%−-]+?(?<![.\d,])(100|[1-9]?\d(?:\.\d+)?)%')


def split_visuals(output: str) -> tuple[str, list]:
    marker = _MARKER.search(output)
    if not marker:
        return output, []
    body, tail = output[:marker.start()].rstrip(), output[marker.end():].strip()
    # 모델이 트레일러 순서를 바꿔도 기존 커버리지 기록은 유지한다.
    ids = re.search(r'(?m)^FACT_IDS: *\[[\d, ]*\]$', tail)
    if ids:
        body += "\n" + ids[0]
        tail = tail[:ids.start()].strip()
    try:
        data = json.loads(tail.removeprefix("```json").removesuffix("```").strip()) if len(tail) <= 3000 else []
    except (ValueError, RecursionError):
        return body, []
    return body, data[:2] if isinstance(data, list) else []


def _ordered(text: str, items: list[str]) -> bool:
    cursor = 0
    for item in items:
        pos = text.find(item, cursor)
        if pos < 0:
            return False
        # 잘린 부호·자릿수·한정어·단위 또는 뒤따르는 부정은 제외한다.
        if re.search(r'(?:[\d+−~-]|\d[.,]|약|최대|최소|마이너스)$', text[:pos].rstrip()) and item[0].isdigit():
            return False
        if pos and text[pos - 1].isalnum():
            return False
        cursor = pos + len(item)
        if re.match(r'[\d.,]\d|[A-Za-z]', text[cursor:]):
            return False
        if re.match(r' *(?:이상|이하|미만|초과|포인트|[~∼]|[이가]? *아니|하지 않|하지 못|미정|취소)', text[cursor:]):
            return False
    return True


def _valid(kind, items) -> bool:
    if not isinstance(kind, str) or kind not in _COUNTS or not isinstance(items, list):
        return False
    lo, hi = _COUNTS[kind]
    if not lo <= len(items) <= hi or not all(
        isinstance(s, str) and 3 <= len(s) <= 60 and s == s.strip()
        and not re.search(r'[<>\n\r*]|https?://', s) for s in items
    ) or len(set(items)) != len(items):
        return False
    if kind == "bars":
        return all(_BAR.fullmatch(s) and not re.search(r'약|최대|최소|증가|감소|상승|하락|마이너스', s) for s in items)
    if kind == "metric":
        match = _NUMBER.search(items[0])
        return bool(match and match.start() >= 2 and not re.search(r'[~∼−+-]|마이너스|에서 *$', items[0][:match.start()]))
    if kind == "timeline":
        dates = [re.match(r'((?:19|20)\d{2})년(?: *(1[0-2]|[1-9])월)?', s) for s in items]
        keys = [(int(m[1]), int(m[2] or 0)) for m in dates if m]
        return len(keys) == len(items) and keys == sorted(set(keys))
    return True


def _place(candidates: list, source: str, paragraphs: list[str]) -> list:
    figures, used = [], set()
    section = -1
    for paragraph in paragraphs:
        if paragraph.startswith(("◾", "##")):
            if "투표" in paragraph:
                break
            section += 1
            continue
        if section < 0 or section in used or len(paragraph) > 700 or paragraphs.count(paragraph) != 1:
            continue
        for proposal in candidates[:2]:
            if not isinstance(proposal, dict):
                continue
            kind, items = proposal.get("kind"), proposal.get("items")
            if not _valid(kind, items):
                continue
            if not _ordered(paragraph.replace("**", ""), items) or not _ordered(source, items):
                continue
            if any(f["items"] == items for f in figures):
                continue
            figures.append({"kind": kind, "anchor": paragraph, "items": items})
            used.add(section)
            break
    return figures


def visual_fields(candidates: list, article: str, paragraphs: list[str]) -> dict:
    """저장할 문단 전체를 고정한다. 편집 후 일치하지 않는 그림은 표시하지 않는다."""
    source = original_article(article)
    figures = _place(candidates, source, paragraphs)
    if not figures:
        # 원문 어미가 달라 비교가 깨지면 모델이 고른 구절 중 양쪽에 그대로 있는
        # 단일 지표만 살린다. 수치나 비교 대상을 새로 조합하지 않는다.
        for proposal in candidates[:2]:
            if not isinstance(proposal, dict) or proposal.get("kind") != "compare":
                continue
            items = proposal.get("items")
            if _valid("compare", items) and _ordered(source, items):
                metrics = [{"kind": "metric", "items": [s.removesuffix("다")]} for s in items]
                figures = _place(metrics, source, paragraphs)[:1]
                if figures:
                    break
    return {"visuals": figures} if figures else {}
