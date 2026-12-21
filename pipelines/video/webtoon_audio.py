"""웹툰 영상 각본의 TTS — 운영 발행 설정(video-settings: provider·보이스)을 그대로 따른다.

    python3 webtoon_audio.py --input script.json --out script.resolved.json
tts.ts 의 코드 기본값(Polly)을 쓰면 운영 보이스(OpenAI)와 달라지므로, 운영 렌더와 같은 video_settings.get_render_env()를 환경변수로 넘긴다.
OpenAI 키는 tts.ts 가 아니라 이 환경에서 읽는다(get_render_env 가 provider 별로 채움).

--whole(기본): 나레이션 전체를 한 번에 합성해 억양이 컷마다 처음부터 다시 시작하지 않게 한다(2026-12-21, 컷별 합성은 컷 경계마다
억양이 끊겨 부자연스러웠음). 컷 경계는 음성의 쉼(ffmpeg silencedetect) 중 글자 수 비율로 예상한 위치에 가장 가까운 것으로 자른다.
--per-cut: 이전 방식(컷마다 따로 합성, scripts/webtoon-audio.ts).
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "common"))
import video_settings  # noqa: E402

# 웹툰 영상 읽기 지시문(2026-12-21 블라인드 비교에서 10종 중 선택: onyx + 앵커 지시문). 운영 영상·팟캐스트 지시문(openai_tts.INSTRUCTIONS)은 바꾸지 않는다.
WEBTOON_INSTRUCTIONS = "뉴스 앵커처럼 차분하고 또렷하게. 약간 빠른 속도로, 문장 끝을 무겁게 내리지 말고 자연스럽게 이어 읽기."


def _silences(mp3: Path) -> tuple[list[tuple[float, float]], float]:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(mp3), "-af", "silencedetect=noise=-35dB:d=0.12", "-f", "null", "-"],
                       capture_output=True, text=True, check=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r)]
    total = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)],
                                 capture_output=True, text=True, check=True).stdout)
    return list(zip(starts, ends)), total


def cut_boundaries(lines: list[str], silences: list[tuple[float, float]], total: float) -> list[float]:
    """컷 경계 시각(초) N-1개. 글자 수 비율로 예상 위치를 잡고, 앞 경계보다 뒤에 있는 쉼 중 가장 가까운 쉼의 가운데를 고른다."""
    weights = [max(len(re.sub(r"\s", "", x)), 1) for x in lines]
    acc, bounds, prev = 0, [], 0.0
    for w in weights[:-1]:
        acc += w
        expect = total * acc / sum(weights)
        mids = [(s + e) / 2 for s, e in silences if (s + e) / 2 > prev + 0.5 and e < total - 0.3]
        if not mids:
            raise RuntimeError("컷 경계로 쓸 쉼을 찾지 못함")
        pick = min(mids, key=lambda m: abs(m - expect))
        bounds.append(pick)
        prev = pick
    return bounds


def whole(script_path: str, out: str, instructions: str) -> None:
    import openai_tts
    openai_tts.INSTRUCTIONS = instructions
    script = json.loads(Path(script_path).read_text(encoding="utf-8"))
    lines = [c["narration"].strip() for c in script["cuts"]]
    text = " ".join(x if x.endswith((".", "?", "!")) else x + "." for x in lines)
    name = hashlib.sha256(json.dumps({"t": text, "v": openai_tts.VOICE, "i": instructions}, ensure_ascii=False).encode()).hexdigest()[:24] + ".mp3"
    mp3 = HERE / "public" / "audio" / name
    mp3.parent.mkdir(parents=True, exist_ok=True)
    if not mp3.exists():
        mp3.write_bytes(openai_tts.synthesize(text))
    sil, total = _silences(mp3)
    b = cut_boundaries(lines, sil, total)
    edges = [0.0, *b, total]
    for i, c in enumerate(script["cuts"]):
        c["duration"] = round(edges[i + 1] - edges[i], 3)
        c.pop("audioFile", None)
    script["audioFile"] = f"audio/{name}"
    Path(out).write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"전체 음성 {total:.2f}s, 쉼 {len(sil)}곳 → 컷 경계 " + ", ".join(f"{x:.2f}" for x in b))


def main() -> None:
    ap = argparse.ArgumentParser(); ap.add_argument("--input", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--instructions", default=WEBTOON_INSTRUCTIONS, help="OpenAI 읽기 지시문(기본: 웹툰용 앵커 지시문)")
    ap.add_argument("--per-cut", action="store_true", help="컷마다 따로 합성(이전 방식)")
    a = ap.parse_args()
    env = {**os.environ, **video_settings.get_render_env()}
    if env.get("TTS_PROVIDER") == "openai" and a.instructions:
        env["OPENAI_TTS_INSTRUCTIONS"] = a.instructions
    print(f"TTS provider={env.get('TTS_PROVIDER')} openai_voice={env.get('OPENAI_TTS_VOICE')} instructions={env.get('OPENAI_TTS_INSTRUCTIONS')}")
    if env.get("TTS_PROVIDER") == "openai" and not a.per_cut:
        os.environ.update({k: v for k, v in env.items() if k.startswith(("OPENAI_", "AWS_"))})
        whole(a.input, a.out, a.instructions)
        return
    subprocess.run(["npx", "tsx", "scripts/webtoon-audio.ts", "--input", a.input, "--out", a.out], cwd=HERE, env=env, check=True)


if __name__ == "__main__":
    main()
