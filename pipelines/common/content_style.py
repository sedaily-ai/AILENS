"""4포맷(레터·웹툰·팟캐스트·영상) 공통 문체·정보 검수 — 2026-12-21.

레터 기준선(letter_style, 2026-12-20)의 검사 가운데 말투와 무관한 것을 여기로 옮겼다. 같은 기사로 만드는
웹툰 자막·팟캐스트 대본·영상 각본은 각자 형식 검사만 있어서, 레터에서 고친 상투구·과장어·내부 용어가
나머지 포맷에 그대로 남아 있었다(12/17~19 발행 40편 진단: 과장어 웹툰 10·팟캐스트 5, 금지 표현 팟캐스트 10).

순수 함수만 둔다. 말투(습니다체·해요체)와 형식(소제목·투표·컷 수)은 포맷별 모듈이 본다.
- text_problems(text): 원문 없이 판정할 수 있는 것 — 금지 표현, 내부 용어 노출, 질문형 상투 도입.
- exaggeration_problems(text, article): 원문에 없는 과장어. 원문이 쓴 낱말(VI '급등·급락' 같은 용어 포함)은 허용한다.
- common_problems(text, article): 둘을 합친 것.
"""
from __future__ import annotations

import re

from claim_guard import original_article

# 금지 표현(기준선 3-4). 해요체·습니다체 활용형을 함께 잡도록 어간까지만 적는다.
BANNED_PATTERNS: list[tuple[str, str]] = [
    (r"의미로\s*읽", "해석 대행(~라는 의미로 읽힘)"),
    (r"점을\s*보여", "해석 대행(~라는 점을 보여 줌)"),
    (r"짐작(?:하게|케)", "해석 대행(~을 짐작하게 함)"),
    (r"셈(?:이에요|입니다|이다|이죠|이지요)", "회피 어미(~인 셈)"),
    (r"하는\s*식(?:이에요|입니다)", "회피 어미(~하는 식)"),
    (r"기본값", "번역투(기본값)"),
    (r"포착(?:돼|되|됐)", "번역투(포착)"),
    (r"진화하고\s*있", "번역투(진화하고 있음)"),
    (r"모습이\s*보(?:여|입)", "번역투(~의 모습이 보임)"),
    (r"눈여겨\s*볼\s*만", "상투구(눈여겨볼 만)"),
    (r"짚어\s*(?:봤|보았|봅)", "상투구(짚어봤)"),
    (r"예사롭지\s*않", "상투구(예사롭지 않다)"),
    (r"이중고", "상투구(이중고)"),
    (r"가세하고\s*있", "상투구(가세하고 있음)"),
    (r"단순(?:한|히)\s*\S+(?:\s+\S+){0,3}\s*(?:이|가)\s*아니라", "허수아비 대비(단순한 A가 아니라 B)"),
    (r"(?:을|를)\s*넘어\s+(?:\S+\s+){0,2}?\S+(?:으로|로)(?=[\s,.]|$)", "허수아비 대비(A를 넘어 B로)"),
    (r"더\s*지켜\s*봐야", "상투구(더 지켜봐야 — 조건은 구체적으로)"),
    (r"(?:접하셨나요|보셨나요|낯설지\s*않으시죠|적\s*있(?:나요|으신가요|으세요))", "질문형 도입 상투구"),
]
_BANNED_RE = [(re.compile(p), why) for p, why in BANNED_PATTERNS]

# 직접인용 — 인용 안의 말은 원문 그대로 두므로 검사에서 뺀다.
QUOTE_RE = re.compile(r"\"[^\"]*\"|“[^”]*”|'[^']*'|‘[^’]*’|「[^」]*」|『[^』]*』")

# 과장어. 크기는 숫자가 말하게 한다(기준선 3-4 보완, 2026-12-20).
EXAGGERATION_WORDS = ("폭증", "급증", "급등", "급락", "폭등", "폭락", "치솟", "역대급", "충격")
_EXAGGERATION_RE = re.compile("|".join(EXAGGERATION_WORDS))

# 독자는 원문 형식을 모른다 — "원문에", "사진 설명만으로는", "팩트시트" 같은 제작 내부 말.
_SOURCE_WORD_RE = re.compile(r"원문(?:에|은|이|의)|취재\s*원문|팩트\s*시트")
_CAPTION_TERM_RE = re.compile(r"사진\s*(?:설명|캡션)|캡션(?:만|으로|에|은|의)")


def strip_quotes(text: str) -> str:
    return QUOTE_RE.sub("", text or "")


def text_problems(text: str) -> list[str]:
    """원문 없이 판정하는 공통 문제. 직접인용 밖만 본다."""
    unquoted = strip_quotes(text)
    problems: list[str] = []
    hits = sorted({why for rx, why in _BANNED_RE if rx.search(unquoted)})
    if hits:
        problems.append("금지 표현: " + ", ".join(hits))
    if _SOURCE_WORD_RE.search(unquoted):
        problems.append("'원문' 같은 내부 용어 노출 — '공개되지 않았습니다'·'확인되지 않았습니다'로 쓴다")
    if _CAPTION_TERM_RE.search(unquoted):
        problems.append("'사진 설명·캡션' 같은 내부 용어 노출 — 독자는 원문 형식을 모른다. 출처 형식을 말하지 않는다")
    return problems


def exaggeration_problems(text: str, article: str) -> list[str]:
    """원문에 없는 과장어. 원문이 같은 낱말을 썼으면(시장 용어 포함) 허용한다."""
    source = original_article(article or "")
    found = sorted({w for w in _EXAGGERATION_RE.findall(strip_quotes(text)) if w not in source})
    if not found:
        return []
    return [f"과장어 {', '.join(found)} — 원문에 없는 말이다. '늘었습니다·증가했습니다·뛰었습니다'로 쓰고 크기는 숫자로 말한다"]


def common_problems(text: str, article: str) -> list[str]:
    return text_problems(text) + exaggeration_problems(text, article)
