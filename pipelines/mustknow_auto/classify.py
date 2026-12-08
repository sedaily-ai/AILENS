"""필수뉴스 일반 선정 — 소거를 거친 후보 전체를 Sonnet 5가 한 번에 보고 고른다.

지면특별코너 4탭(증권/산업/시그널)은 2026-12-09부터 지면 배치 순서만 쓰므로 여기서 다루지
않는다(배치 채점 `score_articles`는 삭제). 이 모듈은 일반 필수뉴스(`_GENERAL_DAILY_CAP`>0일
때만 호출) 전용이다.
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
from bedrock_client import call_text
from json_extract import extract_json_object

from bedrock_models import profile_arn  # noqa: E402
MODEL = profile_arn("mustknow_sonnet5")

_GENERAL_LEAD_CHARS = 200
_GENERAL_MAX_TOKENS = 12000

# 응답이 완성돼도 문법이 깨지는 경우가 있다. 모델이 key를 바꾸던 사고 과정이
# `{"key": "A" if False else "B", ...}` 형태로 출력에 새어 나온다. else 뒤 값이 최종
# 선택이므로 그 문자열만 남기고 치환한다. 그래도 파싱되지 않으면 값을 지어내지 않고 포기한다.
_TERNARY_LEAK_RE = re.compile(r'"[^"]*"\s+if\s+.+?\s+else\s+("[^"]*")')


def _repair_ternary_leak(text: str) -> str:
    return _TERNARY_LEAK_RE.sub(r"\1", text)


def _build_general_prompt(
    candidates: list[dict], context_articles: list[dict] | None, max_count: int
) -> str:
    lines = []
    # 프롬프트(published.md)에는 "최대 20건"이 고정돼 있으므로, 오늘 이미 발행된 건수를 뺀
    # 남은 자리(run.py::_GENERAL_DAILY_CAP)만큼만 고르도록 여기서 덮어쓴다.
    lines.append(
        f"오늘 목표(20건) 중 남은 자리는 {max_count}건입니다. "
        f"위 프롬프트의 '최대 20건'은 이 숫자로 대체합니다 — 최대 {max_count}건만 고르세요.\n"
    )
    # 선정 후보(이번 회차 델타)만으로는 "오늘 무엇이 화제인지" 판단할 표본이 작다.
    # 그날 게재된 전체 기사(제목+카테고리)를 맥락 파악용으로 따로 전달한다.
    if context_articles:
        lines.append(
            "## 오늘 지금까지 게재된 전체 기사 목록 (맥락 파악 전용 — 선정 대상 아님, 이 중에서 고르지 않는다)\n"
        )
        for a in context_articles:
            lines.append(f"- [{a['top_category']}] {a['title']}")
        lines.append("")

    lines.append("## 선정 후보 (이번 회차에 새로 고를 수 있는 기사 — 여기서만 고른다)\n")
    for i, a in enumerate(candidates, 1):
        lead = (a.get("content") or "")[:_GENERAL_LEAD_CHARS]
        lines.append(
            f"[{i}] key={a['key']}\n"
            f"카테고리: {a['top_category']}\n"
            f"제목: {a['title']}\n"
            f"부제: {a.get('sub_title') or '(없음)'}\n"
            f"리드: {lead}\n"
        )
    return "\n".join(lines)


def select_general_articles(
    guide: str,
    candidates: list[dict],
    context_articles: list[dict] | None = None,
    max_count: int = 20,
) -> dict | None:
    """"일반" 카테고리 기사를 최대 `max_count`건 직접 선정한다. 배치 채점이 아니라 소거를
    거친 후보 전체를 한 번에 보고 LLM이 종합 판단한다(설계: docs/prompt/selection/).

    `context_articles`: 그날 게재된 전체 기사(제목+카테고리). 맥락 파악 전용이며 None이면
    후보만으로 판단한다.
    `max_count`: 하루 누적 캡에서 오늘 발행 건수를 뺀 남은 자리. 프롬프트 원문의 "최대 20건"
    고정 문구를 `_build_general_prompt`가 이 값으로 덮어쓴다.

    반환값: {"today_context": str, "candidates_total": int, "excluded_count": int,
    "excluded_reasons": list[str], "selected": [{"key","category","reason"}, ...],
    "overflow_keys": list[str]} 또는 파싱 완전 실패 시 None(호출부는 이번 회차 선정을
    스킵하고 다음 회차에 재시도한다)."""
    if not candidates or max_count <= 0:
        return None
    user_message = _build_general_prompt(candidates, context_articles, max_count)
    try:
        raw = call_text(guide, user_message, model=MODEL, max_tokens=_GENERAL_MAX_TOKENS)
    except Exception as e:
        print(f"[mustknow] select_general_articles Bedrock 호출 실패 — {e}")
        return None

    for attempt_text in (raw, _repair_ternary_leak(raw)):
        try:
            data = extract_json_object(attempt_text)
        except (ValueError, json.JSONDecodeError):
            continue
        if not isinstance(data, dict) or "selected" not in data:
            continue
        valid_keys = {a["key"] for a in candidates}
        selected = [
            row for row in data.get("selected", [])
            if isinstance(row, dict) and row.get("key") in valid_keys
        ]
        # 방어적 하드컷: 프롬프트로 max_count를 지시해도 모델이 초과해 반환할 수 있다.
        # 잘려난 키는 overflow_keys로 노출해, run.py가 "LLM이 거절한 기사"(seen 처리)와
        # "자리가 없어 밀린 기사"(재검토 가능)를 구분하게 한다.
        data["selected"] = selected[:max_count]
        data["overflow_keys"] = [row["key"] for row in selected[max_count:]]
        return data

    print("[mustknow] select_general_articles JSON 파싱 실패(치환 후에도) — 이번 회차 스킵")
    return None
