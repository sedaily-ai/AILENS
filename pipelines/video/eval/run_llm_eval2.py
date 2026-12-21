"""초안 v1 프롬프트 + 생성 단계 변환층(line/label) + 가드 위반 사유를 붙인 1회 재요청으로 골든셋을 측정한다.

운영 프롬프트·DB는 쓰지 않는다(읽기만: 사실 추출용 facts 프롬프트 GET). 모델은 운영 영상과 같은 비용태그 프로필.
    python3 run_llm_eval2.py --n 3 [--only policy] [--facts]
--facts: 운영 0단계(common/facts_extract.extract_facts)를 거쳐 원문 뒤에 [공용 팩트시트]를 붙인 입력으로 생성한다.
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE)); sys.path.insert(0, str(HERE.parent.parent / "common"))
import facts_extract  # noqa: E402
from bedrock_client import MODEL_ID, _get_client  # noqa: E402
from claim_guard import build_party_guardrail  # noqa: E402
from script_adapter import tool_config, to_render_schema  # noqa: E402
from video_script_guard import check_script, passed, _count  # noqa: E402

DRAFT_FULL = (HERE / "video_prompt_style_draft_v1.md").read_text(encoding="utf-8")
DRAFT = DRAFT_FULL.split("## 출력 형식")[0] + (
    "## 출력 형식\n- 각본은 submit_script 도구의 입력으로만 낸다. 컷마다 키는 line(나레이션), label(화면 라벨) 두 개뿐이다. 다른 키를 만들지 않는다.\n")
SYSTEM = f"""당신은 서울경제 AI LENS의 숏폼 영상 각본 작가입니다. 기사 1건을 세로 영상의 나레이션 각본으로 옮깁니다.
기사에 있는 사실만 씁니다. 기사에 없는 수치·사건·주체·인용을 만들지 않습니다. 다른 기사에서 알게 된 내용도 쓰지 않습니다.

{DRAFT}"""
TOOL = tool_config()


def _converse(system: str, user: str, model: str, max_tokens: int, tools: bool) -> dict:
    kw = dict(modelId=model, system=[{"text": system}], messages=[{"role": "user", "content": [{"text": user}]}],
              inferenceConfig={"maxTokens": max_tokens}, additionalModelRequestFields={"thinking": {"type": "disabled"}})
    if tools:
        kw["toolConfig"] = TOOL
    return _get_client().converse(**kw)


def _text_call(system: str, user: str, model: str = MODEL_ID, max_tokens: int = 3000) -> str:
    # 로컬 botocore가 cachePoint를 몰라 운영 call_text를 못 쓴다 — 같은 모델·설정에서 캐시 지점만 뺀 호출.
    resp = _converse(system, user, model, max_tokens, False)
    return next(b["text"] for b in resp["output"]["message"]["content"] if "text" in b)


facts_extract.call_text = lambda guide, user, model=None, max_tokens=1800: _text_call(guide, user, model or facts_extract.MODEL, max_tokens)


def _generate(user: str) -> dict:
    resp = _converse(SYSTEM, user, MODEL_ID, 3000, True)
    for b in resp["output"]["message"]["content"]:
        if "toolUse" in b:
            return b["toolUse"]["input"]
    raise ValueError("toolUse 블록 없음")


def _issues_text(res: list[dict], script: dict) -> str:
    lines = []
    for r in res:
        if r["level"] in ("FAIL", "WARN") and r["name"] != "길이":
            lines.append(f"- [{r['level']}] {r['name']}: {r['detail']}")
        elif r["name"] == "길이" and r["level"] != "PASS":
            lines.append(f"- [{r['level']}] 길이: {r['detail']} → 220~260자로 맞춘다")
    per = ", ".join(f"컷{i}={_count(c.get('narration') or '')}자" for i, c in enumerate(script["cuts"], 1))
    return "\n".join(lines) + f"\n현재 컷별 글자 수: {per}"


def run_one(case: dict, k: int, use_facts: bool) -> dict:
    article = case["source_text"]
    facts = ""
    if use_facts:
        today = case["published_at"][:10].replace("-", "")
        facts = facts_extract.extract_facts(article, today)
        if not facts:
            raise RuntimeError("사실 추출이 빈 값을 돌려줌")
        article = article + "\n\n---\n[공용 팩트시트]\n" + facts
    user = f"[기사 발행일] {case['published_at'][:10]}\n[입력 기사]\n제목: {case['headline']}\n{article}{build_party_guardrail(article)}"
    s1, broken, wrapped = to_render_schema(_generate(user))
    res1 = check_script(s1, tone="hamnida", case=case)
    out = {"case": case["id"], "k": k, "facts": facts, "wrapped1": wrapped, "broken": broken, "first": s1, "res1": res1, "pass1": passed(res1)}
    if any(r["level"] in ("FAIL", "WARN") for r in res1):
        retry = (f"{user}\n\n[직전 각본]\n{json.dumps(s1, ensure_ascii=False)}\n\n"
                 f"[1층 검사에서 나온 문제]\n{_issues_text(res1, s1)}\n\n"
                 "위 문제만 고쳐서 각본 전체를 다시 제출합니다. 컷은 7개(6~8개), 컷당 35자 이하, 합계 220~260자, 습니다체 입말입니다. "
                 "사실·수치는 기사 그대로 두고 기사에 없는 말은 넣지 않습니다. 기사가 '검토 중·계획·전망·주장·분석·개정안'이라고 쓴 것은 단정으로 바꾸지 않습니다. "
                 "기사가 밝힌 날짜(기준일, 발언·행사 날짜)는 말합니다.")
        s2, broken2, _ = to_render_schema(_generate(retry))
        res2 = check_script(s2, tone="hamnida", case=case)
        out.update(final=s2, res2=res2, pass2=passed(res2), broken2=broken2, retried=True)
    else:
        out.update(final=s1, res2=res1, pass2=True, broken2=[], retried=False)
    return out


def main() -> None:
    ap = argparse.ArgumentParser(); ap.add_argument("--n", type=int, default=3); ap.add_argument("--only"); ap.add_argument("--facts", action="store_true")
    a = ap.parse_args()
    cases = [json.loads(l) for l in (HERE / "ai-lens-video-golden-set-v1.jsonl").read_text(encoding="utf-8").splitlines()]
    if a.only:
        cases = [c for c in cases if a.only in c["id"]]
    jobs = [(c, k) for c in cases for k in range(1, a.n + 1)]
    outdir = HERE / ("runs_v2_facts" if a.facts else "runs_v2"); outdir.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as ex:
        results = list(ex.map(lambda ck: run_one(ck[0], ck[1], a.facts), jobs))
    for r in results:
        (outdir / f"{r['case']}_{r['k']}.json").write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding="utf-8")
    report(results, a.facts)


def report(results: list[dict], facts: bool) -> None:
    total = lambda s: sum(_count(c.get("narration") or "") for c in s["cuts"])  # noqa: E731
    print(f"{len(results)}건, 입력={'원문+팩트시트' if facts else '원문'}")
    print(f"1차 통과 {sum(r['pass1'] for r in results)}/{len(results)} | 재요청 후 최종 통과 {sum(r['pass2'] for r in results)}/{len(results)}")
    print(f"cuts 이중 포장 {sum(r['wrapped1'] for r in results)}건 | 키 깨짐 1차 {sum(bool(r['broken']) for r in results)}건, 재요청 후 {sum(bool(r['broken2']) for r in results)}건")
    print(f"길이 중앙값 1차 {statistics.median(total(r['first']) for r in results)}자 → 최종 {statistics.median(total(r['final']) for r in results)}자")
    for r in results:
        bad = [f"{x['level'][0]}:{x['name']}" for x in r["res2"] if x["level"] in ("FAIL", "WARN")]
        print(f"{r['case'][-20:]} #{r['k']} 1차 {'통과' if r['pass1'] else 'FAIL'} → 최종 {'통과' if r['pass2'] else 'FAIL'} | 길이 {total(r['first'])}→{total(r['final'])} | 잔여: {' / '.join(bad)}")


if __name__ == "__main__":
    main()
