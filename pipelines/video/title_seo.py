"""유튜브 제목 다듬기 (2026-11-30) — 검색에서 잘리기 전(앞 약 70자)에 핵심어(회사·사람·숫자)가 먼저 오게 한다.

지금 제목은 "... | November 30 2026"처럼 날짜 꼬리가 붙고 핵심어가 뒤로 밀린다. 날짜는 설명 첫 문장에 이미 있다.
AI가 새 제목을 쓰고, 코드가 검사한다(숫자는 대본·기사에 있어야, 한글·꺾쇠 없음, 길이 상한, 비어 있지 않음).
어느 하나라도 어긋나면 원래 제목을 그대로 쓴다 — 제목 때문에 업로드가 막히지 않는다.
"""
from __future__ import annotations

import re
from typing import Callable

LONG_MAX = 75
SHORTS_MAX = 70  # 뒤에 " #Shorts"(8자)가 붙는다
_HANGUL = re.compile("[\u3131-\u318e\uac00-\ud7a3\u4e00-\u9fff]")
_NUM = re.compile(r"\d[\d,]*(?:\.\d+)?")

_PROMPT = """Rewrite a YouTube title for Seoul Economic Daily's English news series AI PRISM.

Rules:
- Put the most searchable words first: the company, person or topic and the key number or claim from the script.
- Maximum {max} characters. No date, no "AI PRISM", no hashtags, no emojis, no quotes around the title.
- Use only names, numbers and facts that appear in the script. Do not add or change numbers.
- Plain English, no clickbait or ALL CAPS words.
{style}
Output only the new title on one line.

Current title: {title}

Script summary:
{script}
"""

_STYLE = {
    False: "- Long-form: a clear headline that states the topic.",
    True: "- Shorts: a short question or a concrete scene that makes a viewer want the answer.",
}


def _numbers(text: str) -> set[str]:
    return {n.replace(",", "") for n in _NUM.findall(text)}


def check(new: str, source_text: str, max_len: int) -> list[str]:
    problems = []
    if not new.strip():
        problems.append("empty")
    if len(new) > max_len:
        problems.append(f"{len(new)} chars > {max_len}")
    if _HANGUL.search(new):
        problems.append("Korean characters")
    if re.search(r"[<>#]", new):
        problems.append("contains < > or #")
    known = _numbers(source_text)
    for n in _numbers(new):
        if n not in known and not re.fullmatch(r"20\d\d", n):
            problems.append(f"number {n} not in the script")
    return problems


def build(call: Callable[[str, str], str], *, title: str, script_text: str, article_text: str = "", shorts: bool = False) -> str:
    """새 제목. 검사에 걸리거나 호출이 실패하면 원래 제목을 돌려준다."""
    max_len = SHORTS_MAX if shorts else LONG_MAX
    body = _PROMPT.format(max=max_len, style=_STYLE[shorts], title=title, script=script_text.split("Block D")[0].strip()[:6000])
    try:
        new = call("Follow the instructions exactly. Output only the title.", body).strip().strip('"').strip("'").splitlines()[0].strip()
    except Exception as e:  # noqa: BLE001
        print(f"[title-seo] 제목 다듬기 실패 — 원래 제목 사용: {type(e).__name__}")
        return title
    problems = check(new, script_text + "\n" + article_text, max_len)
    if problems:
        print(f"[title-seo] 검사에 걸림 — 원래 제목 사용: {problems} ({new!r})")
        return title
    return new
