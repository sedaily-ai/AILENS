"""R율(검색 누락) 근사 측정 — 공개 API만 사용(DB·자격증명 접근 없음).

정답 목록: 보고서 API 의 연구 단계(주제 핵심어로 14일 기사 최대 8건)가 돌려준 출처 중 제목에 핵심어가 든 기사.
판정: 정답 목록이 비면 A(풀에 없음), 채팅 근거가 정답 목록 기사를 하나라도 담으면 HIT, 아니면 R(검색 누락).
한계: 같은 ILIKE 풀을 쓰므로 동의어처럼 ILIKE 로 못 잡는 누락은 측정하지 못한다.
"""
import argparse, json, time, urllib.request
from pathlib import Path

BASE = "https://ailens.sedaily.ai"


def post(url, payload):
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return json.load(r)
    except Exception as e:
        return {"error": str(e)[:120]}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--url", default=BASE); ap.add_argument("--out", default=""); ap.add_argument("--gap", type=float, default=16)
    a = ap.parse_args()
    qs = json.loads((Path(__file__).parent / "lens_recall.json").read_text())["questions"]
    rows = []
    for q in qs:
        rep = post(f"{a.url}/api/v2/lens-report", {"evidence": [], "topic": " ".join(q["truth"])})
        srcs = rep.get("sources", []) if isinstance(rep, dict) else []
        truth = [s["title"] for s in srcs if any(t in s["title"] for t in q["truth"])]
        chat = post(f"{a.url}/api/v2/lens-chat", {"message": q["q"], "history": [], "prev_evidence": []})
        got = [e["title"] for e in chat.get("evidence", [])]
        if not truth:
            verdict = "A" if "error" not in rep else "ERR"
        else:
            verdict = "HIT" if any(t in got for t in truth) else "R"
        rows.append({**q, "verdict": verdict, "truth_titles": truth, "chat_titles": got, "report_error": rep.get("error")})
        print(f"{q['id']} {verdict:3s} 정답{len(truth)} 근거{len(got)} {q['q'][:24]}")
        time.sleep(a.gap)
    c = {v: sum(r["verdict"] == v for r in rows) for v in ("HIT", "R", "A", "ERR")}
    print("집계", c, "R율(정답이 있는 질문 중)", round(c["R"] / max(1, c["R"] + c["HIT"]), 2))
    if a.out: Path(a.out).write_text(json.dumps(rows, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
