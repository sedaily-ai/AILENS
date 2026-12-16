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


def numbers_supported(text: str, evidence: Iterable[Dict[str, str]], context: str = "") -> bool:
    """문장의 대조 대상 수치가 모두 근거(제목+요지) 안에 있으면 True. 수치가 없으면 True.

    context: 앞선 답변 본문. 이어 묻기에서 직전 답변이 이미 검증을 거친 수치를 다시 말할 때 오탐하지 않게 함께 대조한다."""
    wanted = significant_numbers(text)
    if not wanted:
        return True
    haystack = (" ".join(f"{e.get('title', '')} {e.get('note', '')} {e.get('date', '')}" for e in evidence) + " " + context).replace(",", "")
    return all(n in haystack for n in wanted)
