"""LENS 텍스트 4포맷 OpenAI vs Bedrock 소규모 비교(2026-12-12). 사용: PIPE=<repo>/pipelines python3 lens-openai-text-compare.py <variant> <openai_model|-> <article.txt...>
variant=bedrock 이면 TEXT_OPENAI_MODELS 비움. 결과: oaexp/out/<variant>/<key>/..., results.json"""
import json, os, sys, threading, time, traceback, importlib.util
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

raise SystemExit("웹툰·OpenAI 비교 실행 중지")
PIPE = Path(os.environ["PIPE"])
variant, oa_model, arts = sys.argv[1], sys.argv[2], sys.argv[3:]
if oa_model != "-":
    os.environ["TEXT_OPENAI_MODELS"] = f"*={oa_model}"
os.environ.setdefault("TEXT_OPENAI_SECRET_ID", "ai-labs/openai-webtoon-image")
sys.path.insert(0, str(PIPE / "common"))
OUT = Path(__file__).parent / "out" / variant

import bedrock_client, openai_text  # noqa: E402

stats = {}
lock = threading.Lock()
def rec(kind, **kw):
    with lock:
        stats.setdefault(threading.current_thread().name, []).append({"kind": kind, **kw})

_orig_log = bedrock_client._log_usage
def _log(model, usage):
    rec("bedrock", model=model[-12:], inp=usage.get("inputTokens", 0), out=usage.get("outputTokens", 0),
        cr=usage.get("cacheReadInputTokens", 0), cw=usage.get("cacheWriteInputTokens", 0))
    _orig_log(model, usage)
bedrock_client._log_usage = _log
_orig_line = openai_text.usage_line
def _line(model, usage):
    u = usage.model_dump() if hasattr(usage, "model_dump") else usage
    rec("openai", model=model, inp=u.get("input_tokens", 0), out=u.get("output_tokens", 0),
        cached=(u.get("input_tokens_details") or {}).get("cached_tokens", 0),
        reasoning=(u.get("output_tokens_details") or {}).get("reasoning_tokens", 0))
    return _orig_line(model, usage)
openai_text.usage_line = _line
_orig_call = bedrock_client.call_text
def _call(*a, **k):
    rec("call")
    return _orig_call(*a, **k)

def load(name, path):
    folder = str(path.parent)
    if folder not in sys.path:
        sys.path.insert(0, folder)
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec); sys.modules[name] = m; spec.loader.exec_module(m); return m

letters = load("x_letters", PIPE / "letters" / "pipeline.py")
podcast = load("x_podcast", PIPE / "podcast" / "pipeline.py")
webtoon = load("x_webtoon", PIPE / "webtoon" / "pipeline.py")
video = load("x_video", PIPE / "video" / "generate_script.py")
for m in (letters, podcast, webtoon, video):
    if hasattr(m, "call_text"):
        m.call_text = _call
class StopAfterScript(Exception): pass
def _stop():
    raise StopAfterScript()
webtoon._resolve_image_model = _stop

def run(fmt, art):
    key = Path(art).name.split("_")[0]
    threading.current_thread().name = f"{key}:{fmt}"
    t0 = time.monotonic(); err = None
    try:
        if fmt == "letter":
            letters.run_article(key, art, OUT / "letter")
        elif fmt == "podcast":
            podcast.run_article(key, art, OUT / "podcast", resume=False, script_only=True)
        elif fmt == "webtoon":
            try:
                webtoon.run_article(key, art, OUT / "webtoon", resume=False)
            except StopAfterScript:
                pass
        elif fmt == "video":
            video.generate_script(key, art, OUT / "video", resume=False)
    except Exception as e:  # noqa: BLE001
        err = f"{type(e).__name__}: {str(e)[:300]}"
        traceback.print_exc()
    return {"key": key, "fmt": fmt, "sec": round(time.monotonic() - t0, 1), "error": err,
            "events": stats.get(f"{key}:{fmt}", [])}

jobs = [(f, a) for a in arts for f in ("letter", "podcast", "webtoon", "video")]
with ThreadPoolExecutor(max_workers=12) as ex:
    res = list(ex.map(lambda j: run(*j), jobs))
OUT.mkdir(parents=True, exist_ok=True)
(OUT / "results.json").write_text(json.dumps({"variant": variant, "model": oa_model, "results": res}, ensure_ascii=False, indent=1))
print("DONE", variant)
