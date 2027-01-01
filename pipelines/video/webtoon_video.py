"""웹툰 8컷으로 세로 영상 만들기(발행 파이프라인용, 2026-12-21).

publishing.py 가 VIDEO_MODE=webtoon 일 때 웹툰이 끝난 뒤 부른다. 실패하면 None 을 돌려주고, 호출부는 기존 NewsVideo(generate_video)로 대신 만든다.
순서: 컷 그림의 자막 띠 잘라내기 → 문체 패스로 컷별 나레이션(원문 + 기준일, 8컷 고정) → 나레이션 한 번에 합성 + 쉼으로 컷 나누기
→ 나눈 구간을 받아쓰기로 대조(어긋나면 컷마다 따로 합성) → WebtoonVideo 렌더 → 썸네일.
"""
from __future__ import annotations

import difflib
import json
import os
import re
import shutil
import subprocess
import sys
import traceback
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "common"))

N_CUTS = 8
# 엔딩 카드의 "AI로 제작한 영상입니다" 문구는 넣지 않는다(2026-12-21 사용자 결정).
BRAND, SOURCE = "LENS", "서울경제신문"  # 제호는 2026-12-16 LENS 로 통일


def picture_bottom(img) -> int:
    """그림 아래 자막 띠(단색 배경 + 글자)가 있으면 그림이 끝나는 y, 없으면 높이 그대로.
    맨 아래 줄이 단색이면 띠가 있다고 보고, 아래쪽 절반에서 위→아래로 내려가며 띠 색과 같은 단색 줄이 6줄 이상 이어지는 첫 지점을 찾는다."""
    from PIL import ImageStat
    g = img.convert("L")
    w, h = g.size
    row = lambda y: ImageStat.Stat(g.crop((0, y, w, y + 1)))  # noqa: E731
    bottom = row(h - 1)
    if bottom.stddev[0] > 2:
        return h
    bg = bottom.mean[0]
    flat = lambda y: (lambda s: s.stddev[0] <= 2 and abs(s.mean[0] - bg) <= 3)(row(y))  # noqa: E731
    for y in range(int(h * 0.5), h - 6):
        if all(flat(y + k) for k in range(6)):
            return y
    return h


def prepare_images(cut_paths: list[Path], public_dir: Path) -> tuple[list[str], float]:
    """띠를 잘라 public/webtoon/<이름>/cutN.webp 로 저장. 모든 컷을 가장 낮은 그림 높이에 맞춘다. (staticFile 경로 목록, 가로/세로 비)"""
    from PIL import Image
    imgs = [Image.open(p).convert("RGB") for p in cut_paths]
    bottom = min(picture_bottom(im) for im in imgs)
    public_dir.mkdir(parents=True, exist_ok=True)
    rels = []
    for i, im in enumerate(imgs, 1):
        out = public_dir / f"cut{i}.webp"
        im.crop((0, 0, im.width, bottom)).save(out, "WEBP", quality=90, method=6)
        rels.append(str(out.relative_to(HERE / "public")))
    return rels, imgs[0].width / bottom


def _hangul(s: str) -> str:
    return re.sub(r"[^가-힣0-9]", "", s)


def segments_match(mp3: Path, durations: list[float], lines: list[str], tmp: Path) -> tuple[bool, list[float]]:
    """나눈 구간을 받아쓰기(OpenAI gpt-4o-mini-transcribe)해 각 컷 문장과 비슷한지(유사도 0.6 이상) 본다."""
    import requests
    import openai_tts
    key = openai_tts.get_api_key()
    t, scores = 0.0, []
    for i, (d, line) in enumerate(zip(durations, lines), 1):
        seg = tmp / f"seg{i}.mp3"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.3f}", "-t", f"{d:.3f}", "-i", str(mp3), str(seg)], check=True)
        t += d
        r = requests.post("https://api.openai.com/v1/audio/transcriptions", headers={"Authorization": f"Bearer {key}"},
                          files={"file": seg.open("rb")}, data={"model": "gpt-4o-mini-transcribe", "language": "ko"}, timeout=60)
        r.raise_for_status()
        scores.append(round(difflib.SequenceMatcher(None, _hangul(r.json().get("text", "")), _hangul(line)).ratio(), 2))
    return all(s >= 0.6 for s in scores), scores


def generate_webtoon_video(name: str, article_raw: str, headline: str, published_at: str, webtoon_script: dict, out_dir: Path,
                           *, log_prefix: str = "publish") -> dict | None:
    """성공하면 {"mp4_path", "thumb_path"} (publishing.generate_video 와 같은 모양), 아니면 None."""
    from cost_hold import require_generation_enabled
    require_generation_enabled()
    tag = f"[{log_prefix}] {name} 웹툰영상"
    try:
        work = out_dir / name
        cuts = sorted(webtoon_script.get("cuts") or [], key=lambda c: c["cut"])
        paths = [work / f"컷{c['cut']}.png" for c in cuts]
        if len(cuts) != N_CUTS or not all(p.exists() for p in paths):
            print(f"{tag} 컷 그림이 {N_CUTS}장이 아님({sum(p.exists() for p in paths)}장) — 건너뜀")
            return None

        if webtoon_script.get("penguin_source") and os.environ.get("PENGUIN_QUIZ_VIDEO", "1") == "1":
            try:
                import penguin_video
                short = penguin_video.generate(work, article_raw, published_at, webtoon_script, tag)
                if short:
                    return short
            except Exception as exc:
                print(f"{tag} 펭귄 퀴즈 실패({type(exc).__name__}) — 기존 웹툰 영상으로 전환")

        from webtoon_contract import external_caption
        import video_settings
        from script_style_pass import style_pass
        import webtoon_audio

        rels, aspect = prepare_images(paths, HERE / "public" / "webtoon" / name)
        sp = style_pass(article_raw, headline, published_at, n_cuts=N_CUTS,
                        cuts_hint=[{"type": "webtoon", "caption": external_caption(c)} for c in cuts])
        print(f"{tag} 나레이션 가드 통과={sp['passed']} 호출 {sp['calls']}회")
        if not sp["passed"]:
            return None
        lines = [c["narration"] for c in sp["script"]["cuts"]]
        script = {"brand": BRAND, "source": SOURCE, "pictureRatio": 1.0, "imageAspect": aspect,
                  "cuts": [{"image": rel, "narration": c["narration"], "label": c["caption"], "duration": 0}
                           for rel, c in zip(rels, sp["script"]["cuts"])]}
        draft = work / "webtoon_video_script.json"
        resolved = work / "webtoon_video_script.resolved.json"
        draft.write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")

        env = {**os.environ, **video_settings.get_render_env()}
        ok = False
        if env.get("TTS_PROVIDER") == "openai":
            os.environ.update({k: v for k, v in env.items() if k.startswith("OPENAI_")})
            webtoon_audio.whole(str(draft), str(resolved), webtoon_audio.WEBTOON_INSTRUCTIONS)
            r = json.loads(resolved.read_text(encoding="utf-8"))
            ok, scores = segments_match(HERE / "public" / r["audioFile"], [c["duration"] for c in r["cuts"]], lines, work)
            print(f"{tag} 컷 경계 대조 {'일치' if ok else '불일치 — 컷마다 따로 합성'} {scores}")
        if not ok:
            if env.get("TTS_PROVIDER") == "openai":
                env["OPENAI_TTS_INSTRUCTIONS"] = webtoon_audio.WEBTOON_INSTRUCTIONS
            subprocess.run(["npx", "tsx", "scripts/webtoon-audio.ts", "--input", str(draft), "--out", str(resolved)], cwd=HERE, env=env, check=True)

        mp4 = work / "video.mp4"
        res = subprocess.run(["npm", "run", "render:webtoon", "--", "--input", str(resolved), "--output", str(mp4)],
                             cwd=HERE, env=env, capture_output=True, text=True)
        if res.returncode != 0:
            print(f"{tag} 렌더 실패:\n{res.stdout[-1500:]}\n{res.stderr[-1500:]}")
            return None
        thumb = work / "thumb.jpg"
        subprocess.run(["ffmpeg", "-y", "-ss", "2", "-i", str(mp4), "-frames:v", "1", str(thumb)], capture_output=True)
        # 발행 단계가 script.json 의 컷별 narration 을 이어 붙여 접근성 텍스트로 쓴다.
        shutil.copy(resolved, work / "script.json")
        print(f"{tag} 완료")
        return {"mp4_path": mp4, "thumb_path": thumb if thumb.exists() else None}
    except Exception:
        print(f"{tag} 실패 — 기존 영상으로 대신함\n{traceback.format_exc()}")
        return None
