"""4포맷 공통 정보 규칙 블록 — 운영 DB `content-rules/published`(2026-12-21).

레터·웹툰·팟캐스트·영상은 운영 DB에 각자 프롬프트를 두고 있어, 정보 규칙을 레터에서만 고치면 나머지 포맷은 옛 규칙에 남았다
(2026-12-20 레터 기준선 v17 뒤 진단). 정보 규칙은 이 블록 하나에 두고, 4포맷 생성 메시지에 기존 수치·정당 가드레일과 같은 자리
(입력 기사 뒤)에 붙인다. 말투·형식은 각 포맷 프롬프트가 맡는다.

정본 문서: docs/prompt/content-rules/v1-2026-12-21.md. admin 프롬프트 화면에서 고치면 4포맷에 함께 적용된다.
읽지 못하면 빈 문자열을 돌려주고 발행은 그대로 진행한다(블록이 없으면 2026-12-21 이전 동작과 같다).
한 실행(한 회차) 안에서는 처음 읽은 값을 재사용한다 — 기사마다 4번씩 조회하고, 조회 실패 때마다 재시도 대기가 쌓이는 것을 막는다.
"""
from __future__ import annotations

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


def build_content_rules() -> str:
    """생성 메시지에 붙일 블록. 규칙이 비어 있으면 빈 문자열."""
    rules = load_content_rules()
    return f"\n\n---\n{rules}" if rules else ""
