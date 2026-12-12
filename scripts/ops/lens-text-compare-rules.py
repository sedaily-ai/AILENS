"""규칙 기반 프롬프트 준수 점수(0~100). 저장된 지침의 측정 가능한 항목만 센다.
사용: PIPE=... python score_rules.py  → rules.json"""
import json, os, re, sys, glob
from pathlib import Path

PIPE = Path(os.environ["PIPE"])
sys.path.insert(0, str(PIPE / "common"))
from claim_guard import unsupported_numeric_claims, unsupported_party_terms, numeric_claims, podcast_script_issues  # noqa: E402
from text_utils import strip_code_fence  # noqa: E402
import importlib.util  # noqa: E402

def load(name, path):
    sys.path.insert(0, str(path.parent))
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec)
    sys.modules[name] = m; spec.loader.exec_module(m); return m

video = load("r_video", PIPE / "video" / "generate_script.py")
webtoon = load("r_webtoon", PIPE / "webtoon" / "pipeline.py")

BASE = Path(__file__).parent
ARTS = {Path(p).name.split("_")[0]: open(p).read() for p in glob.glob(str(BASE / "articles" / "*_article.txt"))}
ART_DATE_YEAR = "2026"

def date_flags(out: str, art: str) -> list[str]:
    flags = []
    for kw in ("지난해", "작년"):
        if kw in out and kw not in art:
            flags.append(f"원문에 없는 '{kw}'")
    for y in set(re.findall(r"(20\d\d)\s*[년.\-]", out)):
        if y != ART_DATE_YEAR and y not in art:
            flags.append(f"원문에 없는 연도 {y}")
    return flags

def sents(t):
    return [s.strip() for s in re.split(r"(?<=[.?!])\s+", t.strip()) if s.strip()]

def no_quotes(t):
    return re.sub(r"[“\"][^”\"]*[”\"]", "", t)

def score_letter(md, art):
    checks = {}
    title = re.search(r"\[제목\]\s*(.+)", md)
    t = title.group(1).strip() if title else ""
    checks["제목 20~55자, 숫자로 시작 안 함"] = bool(t) and 20 <= len(t) <= 55 and not t[:1].isdigit()
    lead = re.search(r"\[리드\]\s*(.+?)(?=\n\s*◾|\Z)", md, re.S)
    lt = lead.group(1).strip() if lead else ""
    checks["리드 120~180자"] = 120 <= len(lt) <= 180
    checks["리드 숫자 없음"] = bool(lt) and not re.search(r"\d", lt)
    blocks = re.findall(r"◾\s*(.+?)(?=\n\s*◾|\n\s*--|\n\s*\[|\Z)", md, re.S)
    labels = ("📰 소식", "🔍 실체", "💸 숫자", "⚠️ 다른 시각")
    body = [b for b in blocks if b.startswith(labels)]
    checks["본론 3~4칸"] = 3 <= len(body) <= 4
    used = [next(l for l in labels if b.startswith(l)) for b in body]
    checks["라벨 중복 없음"] = len(used) == len(set(used))
    def body_text(b):
        rest = b.split(":", 1)[1] if ":" in b else b
        m = re.search(r"\?\s*", rest)
        return rest[m.end():].strip() if m else rest.strip()
    lens = [len(body_text(b)) for b in body]
    checks["본론 칸 170~330자"] = bool(lens) and all(170 <= n <= 330 for n in lens)
    one = next((b for b in blocks if b.startswith("💡")), "")
    ot = one.replace("💡 한 가지만 기억한다면", "").strip()
    checks["한 가지만 80~140자"] = 80 <= len(ot) <= 140
    vote = next((b for b in blocks if b.startswith("🗳️")), "")
    checks["투표 ①②③"] = all(c in vote for c in "①②③")
    ed = next((b for b in blocks if b.startswith("✍️")), "")
    et = ed.replace("✍️ 에디터 노트", "").strip()
    checks["에디터 노트 100~160자·2문장"] = 100 <= len(et) <= 160 and len(sents(et)) == 2
    src = re.search(r"--\s*자료:\s*서울경제신문\((\d{4})년\s*(\d+)월\s*(\d+)일\)", md)
    checks["자료 표기·날짜(2026-12-11) 정확"] = bool(src) and src.groups() == ("2026", "12", "11")
    summ = re.search(r"\[핵심 요약\]\s*(.+?)(?=\n\s*\[용어\]|\Z)", md, re.S)
    st = re.sub(r"아래로 스크롤해.*$", "", summ.group(1).strip(), flags=re.S).strip() if summ else ""
    ss = sents(st)
    checks["핵심 요약 3~4문장"] = 3 <= len(ss) <= 4
    checks["핵심 요약 170~240자"] = 170 <= len(st) <= 240
    checks["핵심 요약 '서울경제에 따르면'"] = "서울경제에 따르면" in st
    checks["핵심 요약 습니다체"] = bool(ss) and all(re.search(r"(니다|다)\.$", s) for s in ss)
    haeyo = no_quotes(" ".join([lt, *[body_text(b) for b in body], ot, vote, et]))
    checks["해요체(습니다 종결 없음)"] = not re.search(r"(습니다|입니다|됩니다)\.", haeyo)
    checks["원문 밖 수치 없음"] = not unsupported_numeric_claims(md, art)
    checks["원문 밖 여야 표현 없음"] = not unsupported_party_terms(md, art)
    checks["날짜 오류 없음"] = not date_flags(md, art)
    return checks

def score_podcast(raw, art):
    t = strip_code_fence(raw).strip()
    checks = {}
    checks["코드블록 하나로 출력"] = raw.strip().startswith("```")
    checks["380~520자"] = 380 <= len(t) <= 520
    checks["첫 문장 의문형"] = bool(sents(t)) and sents(t)[0].endswith("?")
    checks["고정 오프닝"] = "같은 뉴스, 네 가지 시선. AILENS입니다." in t
    checks["고정 클로징"] = "같은 뉴스, 네 가지 시선. AILENS였습니다." in t
    checks["'정리하면' 문장"] = "정리하면" in t
    checks["금지 화자 표현 없음"] = not re.search(r"여러분|저는|제가|저도", t)
    checks["수치 2개 이하"] = len(numeric_claims(t)) <= 2
    body = [s for s in sents(t) if "AILENS" not in s]
    checks["문장 40자 이내(90% 이상)"] = bool(body) and sum(len(s) <= 40 for s in body) / len(body) >= 0.9
    checks["원문 밖 수치 없음"] = not unsupported_numeric_claims(t, art)
    checks["코드 검사 통과"] = not podcast_script_issues(raw)
    checks["날짜 오류 없음"] = not date_flags(t, art)
    return checks

def all_text(obj):
    if isinstance(obj, dict):
        return " ".join(all_text(v) for k, v in obj.items() if k not in ("image_prompt", "negative_prompt"))
    if isinstance(obj, list):
        return " ".join(all_text(v) for v in obj)
    return obj if isinstance(obj, str) else ""

def score_webtoon(script, art):
    checks = {}
    try:
        cuts = webtoon._normalize_cuts(json.loads(json.dumps(script)))
        checks["8컷"] = len(cuts) == 8
    except Exception:
        checks["8컷"] = False
    try:
        webtoon.validate_storyboard(json.loads(json.dumps(script)), art)
        checks["각본 검증 통과"] = True
    except Exception:
        checks["각본 검증 통과"] = False
    txt = all_text(script.get("cuts", []))
    checks["원문 밖 수치 없음"] = not unsupported_numeric_claims(txt, art)
    checks["원문 밖 여야 표현 없음"] = not unsupported_party_terms(txt, art)
    checks["날짜 오류 없음"] = not date_flags(txt, art)
    checks["컷마다 근거(fact_ids)"] = bool(script.get("cuts")) and all(c.get("fact_ids") for c in script["cuts"])
    return checks

def score_video(script, art):
    checks = {}
    checks["구조 검증 통과"] = not video.validate_script(script)
    checks["문체 검사(지적 0개=1, 5개 이상=0)"] = 1 - min(len(video.style_issues(script, art)), 5) / 5
    checks["수치 검사 통과"] = not video.number_issues(script, art)
    checks["날짜 검사 통과"] = not video.date_issues(script, art)
    txt = all_text(script)
    checks["날짜 오류 없음"] = not date_flags(txt, art)
    return checks

rows = []
for vdir in sorted((BASE / "out").iterdir()):
    model = vdir.name.replace("_b2", "")
    for fmt, fn, path in (("letter", score_letter, "letter/{k}/레터.md"), ("podcast", score_podcast, "podcast/{k}/대본.md"),
                          ("webtoon", score_webtoon, "webtoon/{k}/1_script.json"), ("video", score_video, "video/{k}/script.json")):
        for k, art in ARTS.items():
            p = vdir / path.format(k=k)
            if not (vdir / fmt / k).exists():
                continue
            if not p.exists():
                rows.append({"model": model, "fmt": fmt, "key": k, "score": 0, "missing": True, "failed": []}); continue
            data = p.read_text()
            if p.suffix == ".json":
                data = json.loads(data)
            try:
                c = fn(data, art)
            except Exception as e:  # noqa: BLE001
                c = {"채점 오류 " + type(e).__name__: False}
            rows.append({"model": model, "fmt": fmt, "key": k, "score": round(100 * sum(c.values()) / len(c), 1),
                         "failed": [n for n, ok in c.items() if float(ok) < 1]})
json.dump(rows, open(BASE / "rules.json", "w"), ensure_ascii=False, indent=1)
from collections import defaultdict
agg = defaultdict(list)
for r in rows:
    agg[(r["model"], r["fmt"])].append(r["score"])
models = sorted({r["model"] for r in rows})
print("model".ljust(12) + "".join(f.rjust(10) for f in ("letter", "podcast", "webtoon", "video")) + "   avg")
for m in models:
    vals = [sum(agg[(m, f)]) / len(agg[(m, f)]) if agg[(m, f)] else float("nan") for f in ("letter", "podcast", "webtoon", "video")]
    print(m.ljust(12) + "".join(f"{v:10.1f}" for v in vals) + f"{sum(vals)/4:7.1f}  n={[len(agg[(m,f)]) for f in ('letter','podcast','webtoon','video')]}")
