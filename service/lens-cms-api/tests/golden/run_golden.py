"""골든셋 실행기 — 운영(또는 지정) /api/v2/lens-chat 에 질문을 보내 자동 판정하고 응답 전문을 저장한다.

사용: python3 tests/golden/run_golden.py [--url URL] [--out 파일.json]
자동 판정은 최소 기준(근거 수, 정규식, 지연)이고, 내용의 옳고 그름은 응답 전문을 사람이 읽어 판정한다.
"""
import argparse, json, re, sys, time, urllib.request
from pathlib import Path

URL = "https://ailens.sedaily.ai/api/v2/lens-chat"
LATENCY_LIMIT = 4.0


def ask(url, message, history, prev):
    body = json.dumps({"message": message, "history": history[-10:], "prev_evidence": prev}).encode()
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    t = time.time()
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r), time.time() - t


def judge(exp, d, sec):
    text, ev = d["text"], d.get("evidence", [])
    checks = {"latency<=4s": sec <= LATENCY_LIMIT}
    if "evidence_min" in exp:
        checks[f"evidence>={exp['evidence_min']}"] = len(ev) >= exp["evidence_min"]
    if exp.get("no_number_notice"):
        checks["no_number_warning"] = "수치 확인 필요" not in (d.get("notice") or "")
    if exp.get("no_article_n"):
        checks["no_'기사N번'"] = not re.search(r"(기사|보도|근거|자료)\s*\d+\s*(번|\))|\d+\s*번째?\s*(기사|보도|근거|자료)", text)
    if "text_regex" in exp:
        checks["text_has_pattern"] = bool(re.search(exp["text_regex"], text, re.S))
    if "text_forbid_regex" in exp:
        checks["no_forbidden_words"] = not re.search(exp["text_forbid_regex"], text, re.S)
    return checks


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=URL)
    ap.add_argument("--out", default="")
    ap.add_argument("--gap", type=float, default=1.0, help="요청 사이 대기(초) — 서버 요청 제한(IP당 분당 12회) 때문에 반복 측정 시 5 이상")
    ap.add_argument("--repeat", type=int, default=1, help="문항당 반복 횟수 — 모델 응답 변동을 보려면 3")
    a = ap.parse_args()
    cases = json.loads((Path(__file__).parent / "lens_chat_golden.json").read_text())["cases"]
    results, passed = [], 0
    for c in cases:
        runs = []
        for _ in range(a.repeat):
            history, prev = [], []
            for s in c["setup"]:
                d, _ = ask(a.url, s, history, prev)
                history += [{"role": "user", "content": s}, {"role": "assistant", "content": d["text"]}]
                prev = d.get("evidence") or prev
                time.sleep(a.gap)
            d, sec = ask(a.url, c["q"], history, prev)
            checks = judge(c["expect"], d, sec)
            runs.append({"ok": all(checks.values()), "sec": round(sec, 1), "checks": checks, "reply": d})
            time.sleep(a.gap)
        ok_n = sum(r_["ok"] for r_ in runs)
        stable = ok_n == len(runs)
        passed += stable
        failed = sorted({k for r_ in runs for k, v in r_["checks"].items() if not v})
        results.append({"id": c["id"], "q": c["q"], "pass_rate": f"{ok_n}/{len(runs)}", "review": c["review"], "runs": runs})
        print(f"[{'PASS' if stable else 'FAIL'}] {c['id']} {ok_n}/{len(runs)} 최대{max(r_['sec'] for r_ in runs):.1f}s " + ("" if stable else str(failed)))
    walks = json.loads((Path(__file__).parent / "lens_chat_golden.json").read_text()).get("walks", [])
    walk_results = []
    generic = {"쉽게 풀어서 설명해줘", "배경을 더 알려줘"}
    for w in walks:
        history, prev, q, steps = [], [], w["start"], []
        seen = []
        for _ in range(w["steps"]):
            d, sec = ask(a.url, q, history, prev)
            labels = [c["label"] for c in d["chips"]]
            ok = bool(d["evidence"]) and not d.get("notice", "").startswith("근거 부족") and q not in seen and sec <= LATENCY_LIMIT + 1
            steps.append({"q": q, "ok": ok, "cards": len(d["evidence"]), "chips": labels, "generic": sum(c in generic for c in labels), "sec": round(sec, 1)})
            seen.append(q)
            history += [{"role": "user", "content": q}, {"role": "assistant", "content": d["text"]}]
            prev = d.get("evidence") or prev
            q = next((c for c in labels if c not in generic and c not in seen), labels[0])
            time.sleep(a.gap)
        good = sum(s["ok"] for s in steps)
        gen = sum(s["generic"] for s in steps)
        walk_results.append({"id": w["id"], "steps": steps})
        print(f"[{'PASS' if good == len(steps) else 'FAIL'}] {w['id']} 답 가능 {good}/{len(steps)} 기본칩 {gen}/{2 * len(steps)}")
    print(f"자동 판정(전 회차 통과 기준) {passed}/{len(cases)}")
    if a.out:
        Path(a.out).write_text(json.dumps({"cases": results, "walks": walk_results}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    sys.exit(main())
