"""숫자 검증(Fact Gate) — 모델이 쓴 문장의 수치가 인용한 근거 기사 안에 실제로 있는지 대조한다.

기사에 없는 숫자를 모델이 만들어 내는 것이 가장 위험한 오류라서, 근거 번호가 달린 문장도 수치가 근거에 없으면 걸러낸다.
순수 문자열 검사이며 모델·DB를 부르지 않는다. 두 자리 이하 정수('2가지', '12월')는 오탐이 많아 대조하지 않는다.
"""
import re
from typing import Dict, Iterable, List

_NUMBER = re.compile(r"\d[\d,]*(?:\.\d+)?")


def _normalize(num: str) -> str:
    return num.replace(",", "").rstrip(".")


def significant_numbers(text: str) -> List[str]:
    """대조 대상 수치만 뽑는다 — 소수이거나 세 자리 이상이거나 % 가 붙은 수."""
    out = []
    for m in _NUMBER.finditer(text):
        n = _normalize(m.group(0))
        followed_by_pct = text[m.end():m.end() + 1] == "%"
        if re.fullmatch(r"(19|20)\d\d", n) and text[m.end():m.end() + 1] == "년":
            continue  # '2026년' 같은 연도 표기는 보도 날짜에서 오는 값이라 대조하지 않는다
        if "." in n or len(n) >= 3 or followed_by_pct:
            out.append(n)
    return out


_WON_AMOUNT = r"(?P<number>\d[\d,]*(?:\.\d+)?)\s*(?P<unit>천|만|억)?\s*원"
_WON_AMOUNT_RE = re.compile(_WON_AMOUNT)
_UNCONFIRMED_AMOUNT = re.compile(
    _WON_AMOUNT + "이라는 금액은 "
    r"(?:확인되지 않아요|확인되지 않습니다|확인할 수 없어요|확인할 수 없습니다)(?=[.!?。]|$)"
)


def all_numbers_supported(text: str, source_text: str, user_text: str = "") -> bool:
    """숫자를 독립된 토큰으로 대조하되, 독자가 제시한 금액을 확인할 수 없다고 밝히는 표현은 허용한다."""
    numbers = {_normalize(match.group()) for match in _NUMBER.finditer(source_text)}
    user_amounts = {(_normalize(match["number"]), match["unit"]) for match in _WON_AMOUNT_RE.finditer(user_text)}
    disclaimed = {
        match.start("number")
        for match in _UNCONFIRMED_AMOUNT.finditer(text)
        if (_normalize(match["number"]), match["unit"]) in user_amounts
    }
    return all(
        match.start() in disclaimed or _normalize(match.group()) in numbers
        for match in _NUMBER.finditer(text)
    )


_NEGATED = re.compile(r"확인되지|확인할 수 없|않습니다|않아요|않았|아닙니다|아니에요|없습니다|없어요|다릅니다|달라요|사실이 아")


def numbers_supported(text: str, evidence: Iterable[Dict[str, str]], context: str = "", user_text: str = "") -> bool:
    """문장의 대조 대상 수치가 모두 근거(제목+요지+날짜) 안에 있으면 True. 수치가 없으면 True.

    context: 앞선 답변 본문. 이어 묻기에서 직전 답변이 이미 검증을 거친 수치를 다시 말할 때 오탐하지 않게 함께 대조한다.
    user_text: 사용자가 한 말. 사용자가 댄 수치('1,400원을 넘었다던데')를 "기사에서 확인되지 않는다"고 부정하는 문장은 그 수치를 대조에서 뺀다.
    (부정이 아닌 문장에서 사용자의 수치를 맞다고 되풀이하면 그대로 근거 대조에 걸린다.)
    """
    haystack = (" ".join(f"{e.get('title', '')} {e.get('note', '')} {e.get('date', '')}" for e in evidence) + " " + context).replace(",", "")
    user_numbers = set(significant_numbers(user_text)) if user_text else set()
    for sentence in re.split(r"(?<=[.!?。])\s+|\n+", text):
        wanted = significant_numbers(sentence)
        if user_numbers and _NEGATED.search(sentence):
            wanted = [n for n in wanted if n not in user_numbers]
        if not all(n in haystack for n in wanted):
            return False
    return True
