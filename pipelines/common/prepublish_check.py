"""발행 직전 점검 — 강조 기호와 단정 표현을 찾아 알려 주기만 한다. 글은 고치지 않는다.

1) raw_marks: ==강조==, **강조** 는 화면이 굵은 글씨로 바꿔 주는 정상 표시다. 짝이 맞지 않는 것처럼
   화면이 풀지 못해 기호가 글자 그대로 보일 곳만 찾는다.
2) overstated_pairs: 원문은 '검토할 수 있다' 같은 가능성으로 썼는데 산출물이 '준비하고 있다'처럼 확정해서 쓴 문장을
   원문 문장과 짝지어 돌려준다. 낱말이 바뀌어도 찾도록 문장끼리 겹치는 말로 짝을 고른다.
   뜻을 이해하는 검사가 아니므로 놓치거나 잘못 짚을 수 있다. 사람이 두 문장을 나란히 보고 판단한다.

자동 발행(common/publishing.py)과 관리자 화면(services/admin-api/routes/posts.py)이 check_post 하나를 함께 쓴다.
"""
from __future__ import annotations

import math
import re
from typing import NamedTuple

from claim_guard import original_article

# ── 강조 기호 ──────────────────────────────────────────────
# 화면(packages/domain/src/content/inlineText.ts)이 푸는 짝과 같은 규칙이다. 한쪽을 바꾸면 같이 바꾼다.
_PAIRED = re.compile(r"==(?=[^\s=])[^=\n]*[^\s=]==|==[^\s=]==|\*\*[^*\n]+\*\*")
_LEFTOVER = re.compile(r"={2,}|\*{2,}")


def plain_text(text: str) -> str:
    """강조 기호만 뗀 글. 소리로 읽는 글(음성 합성)처럼 굵은 글씨가 없는 곳에 쓴다."""
    once = _PAIRED.sub(lambda m: m.group()[2:-2], text or "")
    return once if once == text else plain_text(once)


def raw_marks(text: str, *, baked: bool = False) -> list[str]:
    """기호가 글자 그대로 보일 자리. 앞뒤 글자를 붙여 돌려준다.

    baked: 그림·영상에 이미 새겨진 글. 화면이 굵게 풀 수 없어 짝이 맞는 기호도 찾는다."""
    rest = (text or "") if baked else plain_text(text)
    return [rest[max(0, m.start() - 15):m.end() + 15].replace("\n", " ").strip() for m in _LEFTOVER.finditer(rest)]


# ── 단정 표현 ──────────────────────────────────────────────
class Overstated(NamedTuple):
    output: str
    source: str


_RIEUL = "[" + "".join(chr(0xAC00 + n * 28 + 8) for n in range(399)) + "]"  # 'ㄹ' 받침 글자(할·될·늘어날…)
# '감내할 수 있는 금리'처럼 이름을 꾸미는 '~수 있는'은 능력을 말할 때가 많아 뺀다.
_POSSIBLE = re.compile(
    rf"{_RIEUL}\s*수\s*(?:도|는)?\s*있(?!는|도록|게)|{_RIEUL}\s*가능성|{_RIEUL}\s*것(?:으로|이라)|것으로\s*(?:보인|보여|추정)|전망(?:이다|된다|했다|한다)"
)
# 산출물에 이 가운데 하나라도 있으면 세기를 살린 것으로 본다(질문·조건·계획·당위 포함).
_HEDGED = re.compile(
    rf"수\s*(?:도|는|가)?\s*(?:있|없)|가능|전망|예상|관측|추정|우려|보입니다|보여요|보인다|듯|계획|방침|예정|목표|기대|검토|판단|알려졌"
    rf"|려고|려는|려면|겠|{_RIEUL}\s*(?:것|거|지)|지\s*(?:않|못|주목|관심)|까요|나요|니까|\?|(?:다|으|하|되|이)면\s|해야|돼야|되어야"
    rf"|여지|소지|위험|관건|변수|유력|것으로\s*(?:봤|본|봅|보고|내다)|내다[봤보]|다고\s*(?:봤|본|봅)|여부|[①-⑨]"
)
_STOP = {"있다", "있습", "있는", "없다", "이번", "지난", "올해", "내년", "관련", "대한", "위해", "통해", "따라", "것으", "했습", "합니",
         "그러", "하지", "또한", "특히", "다만", "이는", "이런", "이같", "때문", "경우", "가운", "이후", "이날", "말했", "밝혔", "설명", "전했", "가능", "수도"}
_MIN_SHARED = 3
_MIN_SCORE = 0.4


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?…])[\"”’')]*\s+|\n+", text or "")
    return [p.strip() for p in parts if len(p.strip()) >= 8]


def _keys(text: str) -> set[str]:
    """겹침 비교용 열쇠말. 조사·어미가 달라도 만나도록 한글은 앞 두 글자만 쓴다."""
    keys = {w[:2] for w in re.findall(r"[가-힣]{2,}", text)} | set(re.findall(r"[A-Za-z]{2,}|\d[\d,.]*\d|\d", text))
    return keys - _STOP


def _claim_keys(clause: str) -> set[str]:
    """가능성 표현 바로 앞의 두 낱말('불복 [절차를 검토할] 수 있다'). 앞 절만 옮긴 문장을 잘못 잡지 않게 한다."""
    mark = _POSSIBLE.search(clause)
    if not mark:
        return set()
    words = [w for w in re.findall(r"[가-힣]{2,}", clause[:mark.start()]) if w[:2] not in _STOP]
    return {w[:3] if len(w) >= 5 else w[:2] for w in words[-2:]}  # 긴 합성어는 '이자비용'과 '이자율'을 가른다


def overstated_pairs(output: str, article: str) -> list[Overstated]:
    source = original_article(article)
    lines = []  # (원문 문장, 열쇠말, 가능성으로 말한 낱말 — 확정 문장이면 빈 집합)
    for sentence in _sentences(source):
        claim: set[str] = set()
        for clause in re.split(r"(?<=[고며나만데서]),?\s+(?=\S+\s+\S+\s+\S+)", sentence):
            claim |= _claim_keys(clause)
        lines.append((sentence, _keys(sentence), claim))
    if not any(claim for *_, claim in lines):
        return []
    seen: dict[str, int] = {}
    for _, keys, _ in lines:
        for key in keys:
            seen[key] = seen.get(key, 0) + 1
    weight = {key: math.log(1 + len(lines) / n) for key, n in seen.items()}

    def score(mine: set[str], theirs: set[str]) -> float:
        shared = mine & theirs
        if len(shared) < _MIN_SHARED:
            return 0.0
        total = [sum(weight.get(k, 0) for k in keys) for keys in (mine, theirs)]
        return sum(weight[k] for k in shared) / max(min(total), 0.01)

    found: list[Overstated] = []
    for sentence in dict.fromkeys(_sentences(output)):
        if _HEDGED.search(sentence):
            continue
        keys = _keys(sentence)
        best = max(((score(keys, k), s, claim) for s, k, claim in lines if any(w in sentence for w in claim)),
                   key=lambda x: x[0], default=(0.0, "", set()))
        # 같은 내용을 확정해서 쓴 원문 문장이 더 가까우면 그쪽을 옮긴 것이라 넘어간다.
        rival = max((score(keys, k) for s, k, claim in lines if not claim and any(w in s for w in best[2])), default=0.0)
        if best[0] >= _MIN_SCORE and rival < best[0]:
            found.append(Overstated(sentence, best[1]))
    return found


# ── 글 하나 점검 ───────────────────────────────────────────
class Passage(NamedTuple):
    format: str
    text: str
    baked: bool = False  # 그림·영상에 새겨진 글


def _join(*parts: object) -> str:
    return "\n".join(p.strip() for p in parts if isinstance(p, str) and p.strip())


def _caption(value: object) -> str:
    """웹툰 컷 글은 '화자　대사' 꼴이다. 화자를 떼야 원문 문장과 비교된다."""
    return value.split("　", 1)[-1] if isinstance(value, str) else ""


def _episode_text(penguin: object) -> str:
    """펭귄 웹툰의 제목·부제·퀴즈."""
    if not isinstance(penguin, dict):
        return ""
    quiz = penguin.get("quiz") if isinstance(penguin.get("quiz"), dict) else {}
    return _join(penguin.get("title"), penguin.get("subtitle"), quiz.get("question"), *(quiz.get("choices") or []), quiz.get("answer"))


def passages(post: dict) -> list[Passage]:
    """발행 데이터(headline·subtitle·body_inline)에서 독자가 보는 글을 형식별로 모은다."""
    body = post.get("body_inline") or {}
    html = re.sub(r"<[^>]+>", "\n", body.get("body_html") or "")
    out = [Passage("제목", _join(post.get("headline"), post.get("subtitle"))),
           Passage("본문", _join(html, *(p for p in body.get("body") or [] if isinstance(p, str)), body.get("closing_line")))]
    for lens in body.get("lenses") or []:
        label = lens.get("label") or "글"
        images = [i for i in lens.get("images") or [] if isinstance(i, dict)]
        words = [w for k in lens.get("keywords") or [] if isinstance(k, dict) for w in (k.get("term"), k.get("explain"))]
        out.append(Passage(label, _join(lens.get("question"), *(lens.get("bullets") or []), *(lens.get("paragraphs") or []), *words)))
        for baked in (False, True):
            shown = [i for i in images if bool(i.get("text_caption") or "　" in (i.get("caption") or "")) != baked]
            out.append(Passage(label, _join(*(_caption(i.get("caption")) for i in shown), *(_episode_text(i.get("penguin")) for i in shown)), baked))
        out.append(Passage(label, _join(lens.get("transcript")), baked=label == "영상"))
    return [p for p in out if p.text]


def check_post(post: dict, article: str) -> dict:
    """{"marks": [{format, text}], "overstated": [{format, output, source}]}. 찾기만 하고 고치지 않는다."""
    marks: list[dict] = []
    overstated: list[dict] = []
    for passage in passages(post):
        found = [{"format": passage.format, "text": t} for t in raw_marks(passage.text, baked=passage.baked)]
        marks += [m for m in found if m not in marks]
        pairs = [{"format": passage.format, "output": o, "source": s} for o, s in overstated_pairs(plain_text(passage.text), article)]
        overstated += [p for p in pairs if p not in overstated]
    return {"marks": marks, "overstated": overstated}


def report(result: dict) -> str:
    """사람이 읽는 점검 결과. 걸린 것이 없으면 빈 문자열."""
    lines: list[str] = []
    if result["marks"]:
        lines.append(f"강조 기호가 글자 그대로 보일 곳 {len(result['marks'])}군데")
        lines += [f"  [{m['format']}] …{m['text']}…" for m in result["marks"]]
    if result["overstated"]:
        lines.append(f"원문보다 단정한 듯한 문장 {len(result['overstated'])}개 — 두 문장을 비교해 주세요(자동으로 고치지 않습니다)")
        for p in result["overstated"]:
            lines += [f"  [{p['format']}] {p['output']}", f"    원문: {p['source']}"]
    return "\n".join(lines)
