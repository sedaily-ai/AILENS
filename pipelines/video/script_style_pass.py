"""영상 각본 문체 패스(2026-12-21) — 원문 + 기준일만으로 컷별 나레이션(line)·화면 라벨(label)을 다시 쓴다.

- 4포맷 공용 사실 추출(facts_extract)은 쓰지 않는다. 곁가지(본회의 일정 등)를 "핵심 숫자"로 담아 영상에 새는 것이 측정으로 확인됨.
- 생성 단계에서만 line/label 키를 쓰고 렌더러 스키마(narration/caption)로 되돌린다(`narration` 키 깨짐 8/12 → 0/12).
- 1층 가드(eval/video_script_guard.py)로 검사하고, 위반이 있으면 사유를 붙여 최대 max_retries회 재요청한다.
  후보 중 가장 나은 것(통과 > FAIL 적음 > WARN 적음)을 남기므로 재요청이 결과를 나쁘게 만들지 않는다.
- 운영 기본값은 꺼짐. generate_script.py 가 VIDEO_STYLE_PASS=1 일 때만 부른다.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "eval"))
sys.path.insert(0, str(HERE.parent / "common"))
from bedrock_client import MODEL_ID, _get_client  # noqa: E402
from claim_guard import build_party_guardrail  # noqa: E402
from script_adapter import tool_config, to_render_schema  # noqa: E402
from video_script_guard import _count, check_script, passed  # noqa: E402

DEFAULT_DRAFT = HERE / "eval" / "video_prompt_style_draft_v2.md"
_OUTPUT_RULE = ("## 출력 형식\n- 각본은 submit_script 도구의 입력으로만 낸다. 컷마다 키는 line(나레이션), label(화면 라벨) 두 개뿐이다. "
                "다른 키를 만들지 않는다.\n")
_RETRY_TAIL = ("위 문제만 고쳐서 각본 전체를 다시 제출합니다. 컷은 {n}, 컷당 35자 이하, 합계 220~260자, 습니다체 입말입니다. "
               "사실·수치는 기사 그대로 두고 기사에 없는 말은 넣지 않습니다. 기사가 '검토 중·계획·전망·주장·분석·개정안'이라고 쓴 것은 단정으로 바꾸지 않습니다. "
               "기사가 밝힌 날짜(기준일, 발언·행사 날짜)는 말합니다.")


def _system(draft_path: Path) -> str:
    draft = draft_path.read_text(encoding="utf-8").split("## 출력 형식")[0] + _OUTPUT_RULE
    return ("당신은 서울경제 AI LENS의 숏폼 영상 각본 작가입니다. 기사 1건을 세로 영상의 나레이션 각본으로 옮깁니다.\n"
            "기사에 있는 사실만 씁니다. 기사에 없는 수치·사건·주체·인용을 만들지 않습니다. 다른 기사에서 알게 된 내용도 쓰지 않습니다.\n\n" + draft)


def _generate(system: str, user: str, tools: dict) -> dict:
    # 운영 call_text 는 cachePoint 를 쓰지만 이 패스는 호출 수가 적어 캐시 없이 같은 모델 프로필로 직접 호출한다.
    resp = _get_client().converse(
        modelId=MODEL_ID, system=[{"text": system}], messages=[{"role": "user", "content": [{"text": user}]}],
        inferenceConfig={"maxTokens": 3000}, toolConfig=tools,
        additionalModelRequestFields={"thinking": {"type": "disabled"}})
    for b in resp["output"]["message"]["content"]:
        if "toolUse" in b:
            return b["toolUse"]["input"]
    raise ValueError("toolUse 블록 없음")


def _rank(res: list[dict]) -> tuple[int, int, int]:
    return (0 if passed(res) else 1, sum(r["level"] == "FAIL" for r in res), sum(r["level"] == "WARN" for r in res))


def _issues_text(res: list[dict], script: dict) -> str:
    lines = []
    for r in res:
        if r["name"] == "길이":
            if r["level"] != "PASS":
                lines.append(f"- [{r['level']}] 길이: {r['detail']} → 220~260자로 맞춘다")
        elif r["level"] in ("FAIL", "WARN"):
            lines.append(f"- [{r['level']}] {r['name']}: {r['detail']}")
    per = ", ".join(f"컷{i}={_count(c.get('narration') or '')}자" for i, c in enumerate(script["cuts"], 1))
    return "\n".join(lines) + f"\n현재 컷별 글자 수: {per}"


def style_pass(article: str, headline: str, published_at: str, *, n_cuts: int | None = None, cuts_hint: list[dict] | None = None,
               case: dict | None = None, max_retries: int = 2, draft_path: Path = DEFAULT_DRAFT) -> dict:
    """반환: {"script": {"cuts":[{narration,caption}]}, "passed": bool, "calls": 호출 수, "attempts": [{pass, fail, warn}], "best_index": int, "results": 가드 결과}.
    n_cuts 를 주면 컷 수를 그 값으로 고정한다(기존 각본의 컷에 1:1로 덮어쓸 때). cuts_hint 는 [{"type","caption"}] 로 각 컷의 화면 종류를 알려 준다."""
    system = _system(draft_path)
    lo, hi = (n_cuts, n_cuts) if n_cuts else (6, 8)
    tools = tool_config(lo, hi)
    hint = ""
    if cuts_hint:
        hint = "\n[컷 구성 — 컷 순서와 화면 종류는 고정이다. 각 컷의 나레이션은 그 화면에 맞게 쓴다]\n" + "\n".join(
            f"컷{i}: 화면={h.get('type')}, 현재 자막={h.get('caption')}" for i, h in enumerate(cuts_hint, 1)) + f"\n컷은 정확히 {n_cuts}개다.\n"
    user = (f"[기사 발행일] {published_at[:10]}\n[입력 기사]\n제목: {headline}\n{article}{build_party_guardrail(article)}{hint}")
    cands: list[tuple[dict, list[dict]]] = []
    calls = 0
    prompt = user
    for attempt in range(1 + max_retries):
        s, _broken, _w = to_render_schema(_generate(system, prompt, tools))
        calls += 1
        res = check_script(s, tone="hamnida", case=case)
        cands.append((s, res))
        if passed(res) and not any(r["level"] == "WARN" for r in res):
            break
        if attempt == max_retries:
            break
        best_s, best_res = min(cands, key=lambda c: _rank(c[1]))
        if passed(best_res) and attempt >= 1 and not any(r["level"] == "FAIL" for r in best_res):
            break  # 통과본이 있고 남은 것이 경고뿐이면 더 요청하지 않는다
        tail = _RETRY_TAIL.format(n=f"{n_cuts}개" if n_cuts else "7개(6~8개)")
        prompt = f"{user}\n\n[직전 각본]\n{json.dumps(best_s, ensure_ascii=False)}\n\n[1층 검사에서 나온 문제]\n{_issues_text(best_res, best_s)}\n\n{tail}"
    best_i = min(range(len(cands)), key=lambda i: _rank(cands[i][1]))
    best_s, best_res = cands[best_i]
    return {"script": best_s, "passed": passed(best_res), "calls": calls, "best_index": best_i, "results": best_res,
            "attempts": [{"pass": passed(r), "fail": sum(x["level"] == "FAIL" for x in r), "warn": sum(x["level"] == "WARN" for x in r)} for _, r in cands]}


def merge_narration(script: dict, styled: dict) -> dict | None:
    """기존 각본(type·data·caption 유지)의 narration 만 문체 패스 결과로 바꾼다. 컷 수가 다르면 None(덮어쓰지 않음).
    caption 은 stat·chart 등 화면 데이터와 묶여 있어 바꾸지 않는다."""
    old, new = script.get("cuts") or [], styled.get("cuts") or []
    if not old or len(old) != len(new):
        return None
    merged = json.loads(json.dumps(script))
    for oc, nc in zip(merged["cuts"], new):
        oc["narration"] = nc["narration"]
    return merged
