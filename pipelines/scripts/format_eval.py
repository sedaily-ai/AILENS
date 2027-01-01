#!/usr/bin/env python3
"""4포맷 공통 정보 규칙 드라이런(2026-12-21) — 운영 발행본(Before)과 새 생성본(After)을 같은 자로 잰다.

- 입력은 운영과 같다: daily-xml 원문 + 공용 팩트시트.
- 텍스트만 만든다: 레터 / 팟캐스트 대본(음성 합성 생략) / 웹툰 각본(검증 통과 직후 멈춤, 이미지 생략) / 영상 각본 JSON(렌더 생략).
- 공통 규칙은 LENS_PROMPT_FILE_CONTENT_RULES 로 시험 파일을 쓴다. 운영 DB·운영 글은 읽기만 한다.
- Bedrock 은 각 포맷의 운영 태그 프로파일 그대로(letters/podcast/webtoon_script/video sonnet5, facts).

사용(pipelines/ 에서, boto3 ≥ 1.43.101):
  LENS_PROMPT_FILE_CONTENT_RULES=../docs/prompt/content-rules/v1-2026-12-21.md \\
    python3 scripts/format_eval.py --keys 20128165,20128188 --dates 20261217,20261218 --out /tmp/format-eval
"""
from __future__ import annotations

import argparse
import contextlib
import io
import json
import os
import re
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
for p in (ROOT / "common", ROOT):
    sys.path.insert(0, str(p))

import requests  # noqa: E402

import lens_cms_client as cms  # noqa: E402
import publishing as pu  # noqa: E402
from claim_guard import unsupported_numeric_claims  # noqa: E402
from content_style import exaggeration_problems, text_problems  # noqa: E402
from letter_style import style_problems  # noqa: E402

FORMATS = ("레터", "웹툰", "팟캐스트", "영상")
_RETRY_RE = re.compile(r"반려|재요청|재생성|미통과")


class _StopAfterScript(Exception):
    """웹툰 각본 검증이 끝난 뒤 이미지 생성 전에 멈춘다."""


class _TagLog(io.TextIOBase):
    """여러 스레드의 출력을 한 버퍼에 모은다. 각 포맷 로그는 [이름] 태그로 가른다."""

    def __init__(self, sink):
        self.sink, self.lines, self.lock = sink, [], threading.Lock()

    def write(self, s):
        with self.lock:
            self.sink.write(s)
            self.lines.append(s)
        return len(s)

    def flush(self):
        self.sink.flush()


def measure(text: str, article: str) -> dict:
    return {
        "금지표현·내부용어": text_problems(text),
        "과장어": exaggeration_problems(text, article),
        "원문밖수치": unsupported_numeric_claims(text, article, allow_converted_units=False),
        "글자수": len(text),
    }


def before_texts(source_url: str) -> dict[str, str]:
    found = cms.find_by_source_url(source_url)
    if not found:
        return {}
    post = requests.get(f"{cms.LENS_CMS_API_URL}/admin/posts/{found.get('admin_post_id') or found['id']}",
                        headers=cms._headers(), timeout=30).json()["post"]
    lenses = {l["label"]: l for l in post["body_inline"]["lenses"]}
    return {
        "레터": "\n".join((lenses.get("레터") or {}).get("paragraphs") or []),
        "웹툰": "\n".join((lenses.get("웹툰") or {}).get("bullets") or []),
        "팟캐스트": (lenses.get("팟캐스트") or {}).get("transcript") or "",
        "영상": (lenses.get("영상") or {}).get("transcript") or "",
    }


def gen_letter(mods, name, path, out):
    raw = mods["letters"].run_article(name, str(path), out).read_text(encoding="utf-8")
    return "\n".join(pu.parse_letters(raw)), {"style_problems": style_problems(raw)}


def gen_podcast(mods, name, path, out):
    return mods["podcast"].run_article(name, str(path), out, resume=False, script_only=True).read_text(encoding="utf-8"), {}


def gen_webtoon(mods, name, path, out):
    w = mods["webtoon"]
    feedback = None
    for attempt in range(1, pu.WEBTOON_SCRIPT_ATTEMPTS + 1):
        try:
            w.run_article(name, str(path), out, resume=False, retry_feedback=feedback)
        except _StopAfterScript:
            script = json.loads((out / name / "1_script.json").read_text(encoding="utf-8"))
            return w._screen_text(script), {"attempts": attempt}
        except w.StoryboardRejected as e:
            print(f"[{name}] 웹툰 각본 반려({e}) — 재생성 {attempt}")
            feedback = str(e)
    raise RuntimeError(f"웹툰 각본 {pu.WEBTOON_SCRIPT_ATTEMPTS}회 반려 — 웹툰 없이 발행됨")


def gen_video(mods, name, path, out):
    v = mods["video"]
    script = json.loads(v.generate_script(name, str(path), out, resume=False).read_text(encoding="utf-8"))
    narration = "\n".join(c.get("narration") or "" for c in script.get("cuts", []))
    return narration, {}


GEN = {"레터": gen_letter, "웹툰": gen_webtoon, "팟캐스트": gen_podcast, "영상": gen_video}
SUFFIX = {"레터": "L", "웹툰": "W", "팟캐스트": "P", "영상": "V"}


def run_one(key: str, art: dict, date: str, mods: dict, out: Path, log: _TagLog) -> dict:
    from facts_extract import extract_facts  # noqa: lazy

    source_url = f"https://www.sedaily.com/article/{key}"
    content = art["content"]
    from datetime import datetime, timedelta  # noqa: lazy

    # 신문 daily-xml 은 전날 저녁 게재분이고 발행(팩트시트 기준일)은 다음 날이다 — 운영 frontpage_auto 와 같게 맞춘다.
    facts = extract_facts(content, (datetime.strptime(date, "%Y%m%d") + timedelta(days=1)).strftime("%Y%m%d"))
    path = out / f"{key}_article.txt"
    path.write_text(pu.compose_article_text(art, facts), encoding="utf-8")
    content = pu.compose_article_text(art)  # 측정도 운영 검사와 같은 원문(제목·부제 포함)으로
    before = before_texts(source_url)
    row = {"key": key, "title": art.get("title"), "formats": {}}
    for fmt in FORMATS:
        name = f"{key}-{SUFFIX[fmt]}"
        cell = {"before": measure(before.get(fmt, ""), content) if before.get(fmt) else None}
        try:
            text, extra = GEN[fmt](mods, name, path, out)
            cell["after"] = {**measure(text, content), **extra}
            cell["after_text"] = text
        except Exception as e:  # noqa: BLE001
            cell["after"] = {"실패": f"{type(e).__name__}: {str(e)[:200]}"}
        cell["재시도·반려 로그"] = sum(1 for l in "".join(log.lines).splitlines() if f"[{name}]" in l and _RETRY_RE.search(l))
        row["formats"][fmt] = cell
        print(f"=== {key} {fmt} 끝")
    return row


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--keys", required=True)
    ap.add_argument("--dates", required=True, help="daily-xml 날짜(YYYYMMDD,…) — 원문 검색용, 첫 날짜를 팩트시트 기준일로 쓴다")
    ap.add_argument("--out", required=True)
    ap.add_argument("--workers", type=int, default=3)
    args = ap.parse_args()
    from cost_hold import require_generation_enabled
    require_generation_enabled()
    if not os.environ.get("LENS_PROMPT_FILE_CONTENT_RULES"):
        sys.exit("LENS_PROMPT_FILE_CONTENT_RULES 로 시험할 공통 규칙 파일을 지정해 주세요(운영 DB 미사용).")
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    discovery = pu.load_module("fe_discovery", ROOT / "discovery" / "pipeline.py")
    arts: dict[str, tuple[dict, str]] = {}
    for d in args.dates.split(","):
        for a in discovery.fetch_articles(d):
            arts.setdefault(str(a.get("key")), (a, d))
    mods = {
        "letters": pu.load_module("fe_letters", ROOT / "letters" / "pipeline.py"),
        "podcast": pu.load_module("fe_podcast", ROOT / "podcast" / "pipeline.py"),
        "webtoon": pu.load_module("fe_webtoon", ROOT / "webtoon" / "pipeline.py"),
        "video": pu.load_module("fe_video", ROOT / "video" / "generate_script.py"),
    }

    def _stop():
        raise _StopAfterScript()

    mods["webtoon"]._resolve_image_model = _stop  # 이미지 생성 생략

    log = _TagLog(sys.stdout)
    rows = []
    with contextlib.redirect_stdout(log), ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = []
        for key in args.keys.split(","):
            if key not in arts:
                print(f"원문 {key} 없음 — 건너뜀")
                continue
            art, d = arts[key]
            futs.append(ex.submit(run_one, key, art, d, mods, out, log))
        rows = [f.result() for f in futs]
    (out / "report.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"보고서: {out / 'report.json'}")


if __name__ == "__main__":
    main()
