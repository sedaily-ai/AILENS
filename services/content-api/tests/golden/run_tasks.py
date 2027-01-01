"""과업 시나리오 실행기 — 목표를 주고 (대화로 근거 수집 → 필요하면 보고서 생성) 산출물이 기준을 충족하는지 자동 확인하고 전문을 저장한다.

사용: python3 tests/golden/run_tasks.py [--url BASE] [--out 파일.json]
내용의 옳고 그름은 저장된 산출물을 사람이 읽어 판정한다(자동 기준은 최소 요건).
"""
import argparse, json, re, time, urllib.request
from pathlib import Path

BASE = "https://ailens.sedaily.ai"


def post(url, payload):
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
    t = time.time()
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return json.load(r), time.time() - t, r.status
    except urllib.error.HTTPError as e:
        return {"error": e.read().decode()[:200]}, time.time() - t, e.code


def check_answer(auto, chat):
    ev, text = chat.get("evidence", []), chat.get("text", "")
    res = {}
    if "min_evidence" in auto: res[f"evidence>={auto['min_evidence']}"] = len(ev) >= auto["min_evidence"]
    if "min_distinct_articles" in auto: res[f"distinct_articles>={auto['min_distinct_articles']}"] = len({e["title"] for e in ev}) >= auto["min_distinct_articles"]
    if "min_distinct_dates" in auto: res[f"distinct_dates>={auto['min_distinct_dates']}"] = len({e["date"] for e in ev}) >= auto["min_distinct_dates"]
    if auto.get("ordered_dates"):
        # 본문 속 날짜는 "10일 수치에서 이어진 상승"처럼 되돌아보는 언급이 섞이므로, 보도일(근거 카드 날짜) 중 본문에 나온 것의 순서만 본다.
        cards = sorted({e["date"] for e in ev})
        spoken = [(int(m), int(d)) for m, d in re.findall(r"(\d{1,2})월\s*(\d{1,2})일", text)]
        card_days = {(int(x[:2]), int(x[3:5])) for x in cards if len(x) >= 5}
        seq = [d for d in dict.fromkeys(spoken) if d in card_days]
        res["report_dates_in_text_ascending"] = len(seq) >= 2 and seq == sorted(seq)
    if "min_links" in auto: res[f"links>={auto['min_links']}"] = sum(1 for e in ev if e.get("link")) >= auto["min_links"]
    if "text_regex" in auto: res["text_pattern"] = bool(re.search(auto["text_regex"], text, re.S))
    if "forbid_regex" in auto: res["no_forbidden"] = not re.search(auto["forbid_regex"], text)
    res["no_number_warning"] = "수치 확인 필요" not in (chat.get("notice") or "")
    return res


def check_report(auto, doc, ev):
    secs = doc.get("sections", [])
    lines = [l for s in secs for l in s.get("lines", [])]
    ref_ratio = sum(1 for l in lines if l.get("refs")) / len(lines) if lines else 0
    res = {
        f"sections>={auto['min_sections']}": len(secs) >= auto["min_sections"],
        f"ref_ratio>={auto['min_ref_ratio']}": ref_ratio >= auto["min_ref_ratio"],
        f"unverified<={auto['max_unverified']}": sum(1 for l in lines if l.get("unverified")) <= auto["max_unverified"],
        "has_title": bool(doc.get("title")),
    }
    return res, round(ref_ratio, 2)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--url", default=BASE); ap.add_argument("--out", default=""); ap.add_argument("--gap", type=float, default=8)
    a = ap.parse_args()
    tasks = json.loads((Path(__file__).parent / "lens_tasks.json").read_text())["tasks"]
    out = []
    for t in tasks:
        chat, sec, st = post(f"{a.url}/api/v2/lens-chat", {"message": t["ask"], "history": [], "prev_evidence": []})
        # 보고서 과업은 채팅 근거가 아니라 보고서 출처로 판정한다(채팅은 근거 수집 단계일 뿐).
        auto_chat = {k: v for k, v in t["auto"].items() if t["kind"] != "report" or k not in ("min_evidence", "min_distinct_articles")}
        checks = check_answer(auto_chat, chat) if st == 200 else {"http_ok": False}
        rec = {"id": t["id"], "goal": t["goal"], "ideal": t["ideal"], "chat": chat, "chat_sec": round(sec, 1)}
        if t["kind"] == "report" and st == 200:
            time.sleep(a.gap)
            doc, rsec, rst = post(f"{a.url}/api/v2/lens-report", {"evidence": chat.get("evidence", []), "topic": t["topic"]})
            rec.update({"report": doc, "report_sec": round(rsec, 1), "report_status": rst})
            if rst == 200:
                rchecks, ratio = check_report(t["auto"], doc, chat.get("evidence", []))
                checks.update(rchecks); rec["ref_ratio"] = ratio
                checks[f"report_sources>={t['auto']['min_distinct_articles']}"] = len({x["title"] for x in doc.get("sources", [])}) >= t["auto"]["min_distinct_articles"]
            else:
                checks["report_generated"] = False
        rec["checks"] = checks; rec["ok"] = all(checks.values())
        out.append(rec)
        print(f"[{'PASS' if rec['ok'] else 'FAIL'}] {t['id']} {t['goal'][:30]} 채팅{rec['chat_sec']}s" + (f" 보고서{rec.get('report_sec')}s" if 'report_sec' in rec else "") + ("" if rec["ok"] else " " + str([k for k, v in checks.items() if not v])))
        time.sleep(a.gap)
    print(f"과업 자동 판정 {sum(r['ok'] for r in out)}/{len(out)}")
    if a.out: Path(a.out).write_text(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
