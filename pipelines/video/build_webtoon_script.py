"""웹툰 8컷 영상 각본 만들기 — 문체 패스(script_style_pass)로 컷마다 나레이션·라벨을 쓰고 WebtoonVideo 각본 JSON으로 묶는다.

    python3 build_webtoon_script.py --article 본문.txt --headline "제목" --published 2026-12-20 \\
        --image-prefix webtoon/20128922/cut --image-ext webp --hints 컷힌트.json --out script.json
컷힌트.json: 웹툰 컷 순서대로 그 컷이 보여 주는 장면 한 줄 8개(["한은 건물 앞 반발", ...]). 나레이션을 컷 장면에 맞추는 데 쓴다.
운영 영상(NewsVideo)·운영 프롬프트와 무관한 별도 경로다.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from script_style_pass import style_pass

N_CUTS = 8


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--article", required=True); ap.add_argument("--headline", required=True); ap.add_argument("--published", required=True)
    ap.add_argument("--image-prefix", required=True); ap.add_argument("--image-ext", default="webp")
    ap.add_argument("--hints", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--picture-ratio", type=float, default=1537 / 1839); ap.add_argument("--image-aspect", type=float, default=2304 / 1839)
    ap.add_argument("--retries", type=int, default=2)
    a = ap.parse_args()
    scenes = json.loads(Path(a.hints).read_text(encoding="utf-8"))
    if len(scenes) != N_CUTS:
        raise SystemExit(f"컷 힌트는 {N_CUTS}개여야 함: {len(scenes)}개")
    sp = style_pass(Path(a.article).read_text(encoding="utf-8"), a.headline, a.published, n_cuts=N_CUTS,
                    cuts_hint=[{"type": "webtoon", "caption": s} for s in scenes], max_retries=a.retries)
    print(f"가드 통과={sp['passed']} 호출={sp['calls']}회")
    for r in sp["results"]:
        if r["level"] in ("FAIL", "WARN"):
            print(f"  [{r['level']}] {r['name']}: {r['detail']}")
    script = {"brand": "AI LENS", "source": "서울경제", "disclaimer": "AI로 제작한 영상입니다", "pictureRatio": a.picture_ratio, "imageAspect": a.image_aspect,
              "cuts": [{"image": f"{a.image_prefix}{i}.{a.image_ext}", "narration": c["narration"], "label": c["caption"], "duration": 0}
                       for i, c in enumerate(sp["script"]["cuts"], 1)]}
    Path(a.out).write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")
    for i, c in enumerate(script["cuts"], 1):
        print(f"{i}. [{c['label']}] {c['narration']}")


if __name__ == "__main__":
    main()
