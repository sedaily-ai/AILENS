"""생성 단계 변환층(2026-12-21 결정).

모델이 JSON 키 `narration`을 깨뜨리는 문제(12건 중 8건, `narername`·`narown` 등)를 피하려고 생성 단계에서만
`line`/`label`을 쓰고, 파싱 후 렌더러 스키마(`narration`/`caption`)로 되돌린다. 렌더러와 기존 각본 JSON은 바꾸지 않는다.
toolConfig의 inputSchema는 강제되지 않아 `cuts`가 JSON 문자열로 한 번 더 감싸져 오는 일이 잦아(10~12/12) 풀어 준다.
"""
from __future__ import annotations

import json

GEN_LINE, GEN_LABEL = "line", "label"
TOOL_NAME = "submit_script"


def tool_config(min_cuts: int = 6, max_cuts: int = 8) -> dict:
    item = {"type": "object", "additionalProperties": False, "required": [GEN_LINE, GEN_LABEL], "properties": {
        GEN_LINE: {"type": "string", "description": "컷 나레이션. 습니다체 입말, 35자 이하 한 문장."},
        GEN_LABEL: {"type": "string", "description": "화면 라벨. 2~4단어."}}}
    schema = {"type": "object", "required": ["cuts"], "properties": {"cuts": {"type": "array", "minItems": min_cuts, "maxItems": max_cuts, "items": item}}}
    return {"tools": [{"toolSpec": {"name": TOOL_NAME, "description": "완성한 영상 각본을 제출한다.", "inputSchema": {"json": schema}}}],
            "toolChoice": {"tool": {"name": TOOL_NAME}}}


def unwrap_cuts(tool_input: dict) -> tuple[dict, bool]:
    """cuts가 JSON 문자열이거나 {"cuts":[...]} 문자열이면 풀어서 {"cuts": [...]}로 돌려준다. (결과, 풀었는지)."""
    c = tool_input.get("cuts")
    if isinstance(c, str):
        v = json.loads(c)
        return (v if isinstance(v, dict) and "cuts" in v else {"cuts": v}), True
    return tool_input, False


def to_render_schema(tool_input: dict) -> tuple[dict, list[str], bool]:
    """도구 입력 → 렌더러 스키마. (각본, 키 문제 목록, cuts를 풀었는지). 알 수 없는 키는 버리고 필수 키가 없으면 빈 문자열로 둔다
    (가드의 스키마·길이·라벨 검사가 FAIL로 잡는다)."""
    inp, wrapped = unwrap_cuts(tool_input)
    problems, cuts = [], []
    for i, c in enumerate(inp.get("cuts") or [], 1):
        if not isinstance(c, dict):
            problems.append(f"[컷{i}] 객체가 아님")
            cuts.append({"narration": "", "caption": ""})
            continue
        extra = sorted(set(c) - {GEN_LINE, GEN_LABEL})
        miss = [k for k in (GEN_LINE, GEN_LABEL) if not isinstance(c.get(k), str)]
        if extra or miss:
            problems.append(f"[컷{i}] " + (f"알 수 없는 키 {extra} " if extra else "") + (f"누락 {miss}" if miss else ""))
        cuts.append({"narration": c.get(GEN_LINE) if isinstance(c.get(GEN_LINE), str) else "",
                     "caption": c.get(GEN_LABEL) if isinstance(c.get(GEN_LABEL), str) else ""})
    return {"cuts": cuts}, problems, wrapped
