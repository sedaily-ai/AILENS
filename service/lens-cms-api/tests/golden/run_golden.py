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
        checks["no_'기사N번'"] = not re.search(r"기사\s*\d+\s*번|\d+\s*번\s*기사", text)
    if "text_regex" in exp:
        checks["text_has_pattern"] = bool(re.search(exp["text_regex"], text))
    if "text_forbid_regex" in exp:
        checks["no_forbidden_words"] = not re.search(exp["text_forbid_regex"], text)
    return checks


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=URL)
    ap.add_argument("--out", default="")
    a = ap.parse_args()
    cases = json.loads((Path(__file__).parent / "lens_chat_golden.json").read_text())["cases"]
    results, passed = [], 0
    for c in cases:
        history, prev = [], []
        for s in c["setup"]:
            d, _ = ask(a.url, s, history, prev)
            history += [{"role": "user", "content": s}, {"role": "assistant", "content": d["text"]}]
            prev = d.get("evidence") or prev
            time.sleep(1)
        d, sec = ask(a.url, c["q"], history, prev)
        checks = judge(c["expect"], d, sec)
        ok = all(checks.values())
        passed += ok
        results.append({"id": c["id"], "q": c["q"], "ok": ok, "sec": round(sec, 1), "checks": checks, "review": c["review"], "reply": d})
        print(f"[{'PASS' if ok else 'FAIL'}] {c['id']} {sec:.1f}s 근거{len(d.get('evidence', []))}건 " + ("" if ok else str([k for k, v in checks.items() if not v])))
        time.sleep(1)
    print(f"자동 판정 {passed}/{len(cases)}")
    if a.out:
        Path(a.out).write_text(json.dumps(results, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    sys.exit(main())
