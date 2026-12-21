"""골든셋 측정 러너 — 운영 연결 모듈(script_style_pass.style_pass)을 그대로 불러 통과율·호출 수를 잰다.

입력은 원문 + 기준일(발행일)이다. 4포맷 공용 팩트시트는 쓰지 않는다.
    python3 run_llm_eval2.py --n 3 [--only policy] [--retries 2] [--draft video_prompt_style_draft_v2.md]
운영 프롬프트·DB는 쓰지 않는다. 모델은 운영 영상과 같은 비용태그 프로필.
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from script_style_pass import style_pass  # noqa: E402
from video_script_guard import _count  # noqa: E402


def run_one(case: dict, k: int, retries: int, draft: Path) -> dict:
    out = style_pass(case["source_text"], case["headline"], case["published_at"], case=case, max_retries=retries, draft_path=draft)
    return {"case": case["id"], "k": k, **out}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=3); ap.add_argument("--only"); ap.add_argument("--retries", type=int, default=2)
    ap.add_argument("--draft", default="video_prompt_style_draft_v2.md")
    a = ap.parse_args()
    cases = [json.loads(l) for l in (HERE / "ai-lens-video-golden-set-v1.jsonl").read_text(encoding="utf-8").splitlines()]
    if a.only:
        cases = [c for c in cases if a.only in c["id"]]
    draft = HERE / a.draft
    with ThreadPoolExecutor(max_workers=4) as ex:
        results = list(ex.map(lambda c_k: run_one(c_k[0], c_k[1], a.retries, draft), [(c, k) for c in cases for k in range(1, a.n + 1)]))
    outdir = HERE / f"runs_style_r{a.retries}"; outdir.mkdir(exist_ok=True)
    for r in results:
        (outdir / f"{r['case']}_{r['k']}.json").write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding="utf-8")
    report(results)


def report(results: list[dict]) -> None:
    n = len(results)
    first = sum(r["attempts"][0]["pass"] for r in results)
    final = sum(r["passed"] for r in results)
    calls = sum(r["calls"] for r in results)
    print(f"{n}건 | 1차 통과 {first}/{n} | 재요청 후 최종 통과 {final}/{n} | 호출 {calls}회(건당 {calls / n:.2f}, 1차만이면 {n}회 → 증가 {calls / n:.2f}배)")
    print(f"길이 중앙값 {statistics.median(sum(_count(c.get('narration') or '') for c in r['script']['cuts']) for r in results)}자")
    for cid in sorted({r["case"] for r in results}):
        rs = [r for r in results if r["case"] == cid]
        print(f"  {cid}: 1차 {sum(r['attempts'][0]['pass'] for r in rs)}/{len(rs)} → 최종 {sum(r['passed'] for r in rs)}/{len(rs)}, 호출 {sum(r['calls'] for r in rs)}")
    for r in results:
        bad = [f"{x['level'][0]}:{x['name']}" for x in r["results"] if x["level"] in ("FAIL", "WARN")]
        print(f"{r['case'][-18:]} #{r['k']} {'통과' if r['passed'] else 'FAIL'} (시도 {r['calls']}) | {' / '.join(bad)}")


if __name__ == "__main__":
    main()
