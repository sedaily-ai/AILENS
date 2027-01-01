"""4포맷 공통 정보 규칙 블록 — 운영 DB `content-rules/published`(2026-12-21).

레터·웹툰·팟캐스트·영상은 운영 DB에 각자 프롬프트를 두고 있어, 정보 규칙을 레터에서만 고치면 나머지 포맷은 옛 규칙에 남았다
(2026-12-20 레터 기준선 v17 뒤 진단). 정보 규칙은 이 블록 하나에 두고, 4포맷 생성 메시지에 기존 수치·정당 가드레일과 같은 자리
(입력 기사 뒤)에 붙인다. 말투·형식은 각 포맷 프롬프트가 맡는다.

정본 문서: docs/prompt/content-rules/v1-2026-12-21.md. admin 프롬프트 화면에서 고치면 4포맷에 함께 적용된다.
CMS를 읽지 못해도 가능성 표현 유지 규칙은 항상 붙인다.
한 실행(한 회차) 안에서는 처음 읽은 값을 재사용한다 — 기사마다 4번씩 조회하고, 조회 실패 때마다 재시도 대기가 쌓이는 것을 막는다.
"""
from __future__ import annotations

import re

import ddb_prompt

_CATEGORY = "content-rules"
_cache: dict[str, str] = {}


def load_content_rules() -> str:
    if _CATEGORY not in _cache:
        try:
            _cache[_CATEGORY] = (ddb_prompt.load_prompt(_CATEGORY) or "").strip()
        except Exception as e:  # noqa: BLE001 — 공통 규칙이 없다고 발행을 멈추지 않는다
            print(f"[content_rules] 공통 정보 규칙을 읽지 못해 생략({type(e).__name__}: {e})")
            _cache[_CATEGORY] = ""
    return _cache[_CATEGORY]


MODALITY_RULE = (
    "제목·요약·대사·마무리·자막 모두 원문과 같은 확실성으로 쓴다. "
    "‘검토할 수 있다’는 가능성이다. ‘검토하고 있다’, ‘검토 중’, ‘법정에서 물을 준비를 하고 있다’처럼 "
    "착수·결정·소송 준비로 단정하지 않는다. 짧게 줄일 때도 조건과 주체를 남긴다. "
    "기자가 설명한 가능성을 당사자의 발표나 발언으로 옮기지 않는다."
)


def build_content_rules() -> str:
    rules = load_content_rules()
    return "\n\n---\n" + (rules + "\n" if rules else "") + MODALITY_RULE


def overstates_appeal(script: str, article: str) -> bool:
    """법적 불복 가능성만 보도된 경우의 진행형·준비 단정 두 유형을 잡는다."""
    possible = r"(?:불복 절차|이의신청|행정소송)[^.?!\n]{0,36}검토할\s*수\s*있"
    asserted = (r"(?:불복 절차|이의신청|행정소송)[^.?!\n]{0,36}검토\s*(?:하고\s*있|중(?:입|이|[.?!]|$))"
                r"|(?:법정에서|소송을?)[^.?!\n]{0,25}준비(?:를)?\s*하고\s*있")
    return bool(re.search(possible, article) and not re.search(asserted, article)
                and re.search(asserted, script))
