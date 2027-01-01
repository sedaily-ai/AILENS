"""검수한 레터에서 한 장 경제 B형에 쓸 문장을 골라낸다. 별도 모델 호출 없음."""
import base64
import html
import re
from difflib import SequenceMatcher
from string import Template
from unicodedata import east_asian_width

from claim_guard import unsupported_numeric_claims, unsupported_party_terms
from content_style import common_problems, strip_quotes
from content_rules import overstates_appeal
from letter_parse import parse_letter_summary_bullets, parse_letter_title, parse_letters
from letter_style import qualifier_problems

# 삽화는 기사에 명시된 대상만 사용한다. 미체결 계약에 악수 그림을 쓰지 않는다.
# 셀 번호는 판화 원본 순서다. 검색 우선순위를 바꿔도 위치는 고정한다.
SCENES = {
    "gaming": ("industry.png", 4, r"e스포츠|프로게임|게임단"),
    "speech": ("industry.png", 3, r"신년사|시무식"),
    "pharma": ("industry.png", 0, r"제약|의약품|신약|주사제|휴온스"),
    "office": ("industry.png", 2, r"회장실|경영진|대표이사|조직.?개편"),
    "rental": ("engraving.png", 0, r"정수기|SK인텔릭스|SK매직"),
    "power": ("engraving.png", 1, r"전력|전기료|전력망|데이터센터"),
    "chip": ("industry.png", 1, r"반도체|삼전닉스|삼성전자[·와 ]+SK하이닉스|HBM"),
    "court": ("engraving.png", 4, r"대법원|탄핵|재판|판결|법원"),
    "factory": ("engraving.png", 3, r"로봇|자동차|생산라인|생산 라인"),
    "market": ("engraving.png", 2, r"목표가|증시|주가|상장|증권|코스피|코스닥|배당|ETF|시가총액|관리종목"),
    "deal": ("engraving.png", 5, r"계약을 체결했|협약을 맺었|인수를 완료했|합병을 완료했"),
    "press": ("industry.png", 5, r"."),
}
METRIC = re.compile(r"(?:약 |최대 |최소 )?\d[\d,.]*(?:조 |만 )?[\d,.]*(?:억|조|만)?(?:[~∼]\d[\d,.]*(?:조|억|만)?)? ?(?:원|달러|%p?|건|명|곳|대|배|GW)(?: 이상| 이하| 미만| 초과)?")
NOISE = re.compile(r"표출됐|기자입니다|무단전재|https?://|[<>*_#①②③]|\[.+?\]|^(?:이 기사|자료|투표|또 |이 중 |이는 |이들은 |그는 |이와 |이에 |다만 이 )")


def _distinct(text, others):
    for other in others:
        if text in other or other in text or SequenceMatcher(None, text, other).ratio() > .66:
            return False
    return True


CARD_GUIDE = """
[한 장 경제 카드 추가 지침]
위 LENS_VISUALS 배열의 도해 0~2개 뒤에 카드 객체 한 개를 추가한다. 도해가 없어도 카드는 쓴다.
마지막 객체 형식은 {"kind":"card","items":["제목","요약","근거 1","근거 2"]}다. 카드에만 아래 지침을 적용한다.
제목은 주체와 변화를 담은 명사구 15~30자. 의문형·홍보문·과장어와 영업익·상폐 같은 축약어를 피한다.
요약 40~75자, 근거 각각 30~70자. 각 줄은 주체와 서술어가 호응하는 한 문장으로 쓴다.
요약에서 사건과 배경, 첫 근거에서 출처가 있는 수치나 사실, 둘째 근거에서 조건이나 영향을 밝힌다.
원문에서 확인한 내용만 남긴다. 제목을 다시 풀어 쓰지 않는다. 앞 문장 없이도 누가 무엇을 했는지 알 수 있게 쓴다.
본문은 모두 -습니다/-ㅂ니다 보도체. 같은 서술어를 반복하지 않는다. 막연한 관심·기대·관측 대신 누가 무엇을 예상했는지 쓴다.
직접인용은 간접화법으로 옮기고 발언 주체를 밝힌다. 추진·검토·전망·반박과 확정을 구분한다.
비교 기준과 단위, 약·최대·이상 등 한정어를 보존한다. 올해·내년·지난달 대신 원문 보도일에 맞춘 연월을 쓴다.
"""
_VAGUE = re.compile(r"관심이 쏠|주목됩니다|귀추가|촉각|관건입니다|진두지휘|컨트롤타워|전망될 전망|전망될 것으로")
_RELATIVE = re.compile(r"올해|내년|지난해|다음 *달|지난 *달|내달|이달|어제|오늘|내일")
_FRAGMENT = re.compile(r"^(?:하지만 |따라서 |다만 |같은 기간|이 중|그 결과|기존에는|양사는|이 기한|이런 |언급된 )|이 발언|이 비율|이 추세|이 같은|이 이익 요건")


def _sentence(line, source):
    prose = strip_quotes(line)
    return (line.count('"') % 2 == 0 and line.count("“") == line.count("”")
            and prose.endswith("니다.") and not re.search(r"[.!?](?:\s|$)", prose[:-1])
            and not (NOISE.search(line) or _VAGUE.search(prose) or _FRAGMENT.search(prose)
                     or _RELATIVE.search(prose) or common_problems(line, source)))


def _extract(raw, source):
    """이전 레터를 단독 렌더할 때만 사용한다."""
    title = parse_letter_title(raw) or ""
    deck = next(iter(parse_letter_summary_bullets(raw)), "")
    candidates = []
    deck_metrics = set(METRIC.findall(deck))
    for paragraph in parse_letters(raw):
        if paragraph.startswith(("◾", "##")) and "투표" in paragraph:
            break
        if paragraph.startswith(("◾", "##")):
            continue
        for s in re.split(r"(?<=[.!?])\s+", paragraph):
            if not 18 <= len(s) <= 96 or not _sentence(s, source):
                continue
            # 다른 문단에서 떼어낸 한 문장이 독립적으로 읽혀야 한다.
            if not _distinct(s, [deck]) or unsupported_numeric_claims(s, source):
                continue
            metrics = set(METRIC.findall(s))
            novel = metrics - deck_metrics
            weight = 3 * min(2, len(novel))
            if re.search(r"때문|배경|사업구조|사업을 재편|여파|원인|이유", s):
                weight += 4
            if re.search(r"전년|대비|영향|전망|가능성", s):
                weight += 1
            candidates.append((weight, len(candidates), s, metrics))
    # 앞뒤 문맥을 잃지 않도록 원인이나 전망과 구체적인 근거를 함께 고른다.
    details = []
    used = set()
    for _, order, s, metrics in sorted(candidates, key=lambda item: -item[0]):
        if (metrics and metrics <= used) or not _distinct(s, [line for _, line in details]):
            continue
        details.append((order, s))
        used.update(metrics)
        if len(details) == 2:
            break
    if len(details) != 2:
        raise ValueError("한 장 경제 독립 근거 두 개 필요")
    details = [s for _, s in sorted(details)]
    return [title, deck, *details]


def brief(article, raw):
    source = article["title"] + " " + article["content"]
    lines = article["card_lines"] if "card_lines" in article else _extract(raw, source)
    if not isinstance(lines, list) or len(lines) != 4 or not all(
        isinstance(line, str) and line and line == line.strip() and "\n" not in line for line in lines
    ):
        raise ValueError("한 장 경제 카드 문안 누락")
    title, deck, *details = lines
    if (not 4 <= len(title) <= 48 or NOISE.search(title) or _VAGUE.search(title)
            or _RELATIVE.search(title) or re.search(r"[.!?]$|(?:했다|한다|니다|이다|됐다|해요|돼요)$", title)
            or common_problems(title, source)):
        raise ValueError("한 장 경제 제목 검토 필요")
    if not 15 <= len(deck) <= 108 or not all(18 <= len(s) <= 96 for s in details):
        raise ValueError("한 장 경제 분량 검토 필요")
    for i, line in enumerate(lines[1:], 1):
        if not _sentence(line, source) or not _distinct(line, lines[1:i]):
            raise ValueError("한 장 경제 종결어미·표현·중복 검토 필요")
    text = " ".join([title, deck, *details])
    if (unsupported_numeric_claims(text, source) or unsupported_party_terms(text, source)
            or qualifier_problems(text, source) or overstates_appeal(text, source)):
        raise ValueError("한 장 경제 수치·한정어 확인 필요")
    headline = article["title"] + " " + title
    scene = next((name for name, (_, _, pattern) in SCENES.items()
                  if name != "press" and re.search(pattern, headline)), None)
    if not scene:
        scene = next(name for name, (_, _, pattern) in SCENES.items() if re.search(pattern, text))
    return dict(title=title, summary=deck, details=details, scene=scene)


def layout(fields, template, font, sprite):

    def emphasis(s):
        marked = METRIC.sub(lambda m: "<b>" + m[0].replace(" ", "&nbsp;") + "</b>", html.escape(s))
        return re.sub(r"\S+", lambda m: "<i>" + m[0] + "</i>", marked)

    sheet, index, _ = SCENES[fields["scene"]]
    row, col = divmod(index, 2)
    y = (0, -410, -820)[row] if sheet == "engraving.png" else (0, -413, -817)[row]
    title = re.sub(r"(?<!\S)(옛|전|현|약|최대|최소) ", r"\1 ", fields["title"])

    # 긴 제목은 단어 경계에서 두 줄의 시각적 길이가 비슷하도록 나눈다.
    def width(value):
        return sum(1 if east_asian_width(c) in "WF" else .53 for c in value)

    splits = [i for i, c in enumerate(title) if c == " "]
    if splits and width(title) > 12:
        mid = min(splits, key=lambda i: abs(width(title[:i]) - width(title[i+1:])))
        lines = [title[:mid], title[mid+1:]]
    else:
        lines = [title]
    size = min(72, int(908 / max(width(line) for line in lines)))
    if size < 42:
        raise ValueError("한 장 경제 제목 분량 초과")
    first, last = fields["details"]
    return Template(template.decode()).substitute(
        font=base64.b64encode(font).decode(), sprite=base64.b64encode(sprite).decode(), x=-920 * col, y=y,
        heading=size,
        deck=37 if len(fields["summary"]) <= 76 else 33,
        detail=36 if max(len(first), len(last)) <= 70 else 32,
        title="<br>".join(emphasis(line) for line in lines), summary=emphasis(fields["summary"]),
        first=emphasis(first), last=emphasis(last), category=html.escape(fields["category"]),
        date=fields["date"], key=fields["key"],
    )
