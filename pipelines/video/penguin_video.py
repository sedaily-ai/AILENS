"""검증한 펭귄 각본 → 21초 세로 퀴즈. 임시 폴더에서 전부 성공한 경우에만 발행 파일 교체."""
from __future__ import annotations

import json
import math
import subprocess
import tempfile
import wave
from array import array
from pathlib import Path

from quiz_audio import soundtrack
from quiz_frames import FPS, H, W, frames
from quiz_plan import plan


def _levels(path):
    with wave.open(str(path)) as f:
        width = f.getframerate() // FPS
        while data := f.readframes(width):
            block = array("h", data)
            yield math.sqrt(sum(n * n for n in block) / len(block))


def render(story, folder: Path, dest: Path, date: str, voice: Path):
    duration = sum(cut["duration"] for cut in story["cuts"])
    levels = list(_levels(voice))
    if len(levels) != duration * FPS:
        raise ValueError("화면과 음성 길이가 다름")
    path = dest / "video.mp4"
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-nostdin",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        f"{W}x{H}",
        "-r",
        str(FPS),
        "-i",
        "pipe:0",
        "-i",
        str(voice),
        "-c:v",
        "libx264",
        "-threads",
        "3",
        "-preset",
        "veryfast",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "144k",
        "-movflags",
        "+faststart",
        str(path),
    ]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
        for i, image in enumerate(frames(story, folder, date, levels)):
            if i == 3 * FPS:
                image.save(dest / "thumb.jpg", quality=94)
            proc.stdin.write(image.tobytes())
        proc.stdin.close()
        if proc.wait(timeout=60) or i + 1 != duration * FPS:
            raise ValueError("영상 인코딩 실패")
    (dest / "script.json").write_text(json.dumps(story, ensure_ascii=False, indent=2), encoding="utf-8")


def generate(folder, article, date, script, tag):
    import video_settings

    if video_settings.get_render_settings()["provider"] != "openai":
        return None
    try:
        story = plan(script, article, date)
    except ValueError as exc:
        print(f"{tag} 퀴즈 자료 또는 각본 검사 실패 ({type(exc).__name__})")
        raise
    if not story:
        print(f"{tag} 펭귄 퀴즈 교열 반려")
        return None
    with tempfile.TemporaryDirectory(dir=folder, prefix="short-") as tmp:
        work = Path(tmp)
        stage = "음성"
        try:
            voice = soundtrack(story, work)
            stage = "렌더"
            render(story, folder, work, date, voice)
        except Exception as exc:
            print(f"{tag} 퀴즈 {stage} 실패 ({type(exc).__name__})")
            raise
        for name in ("thumb.jpg", "script.json", "video.mp4"):
            (work / name).replace(folder / name)
    print(f"{tag} 펭귄 퀴즈 완료 ({story['mode']})")
    return {"mp4_path": folder / "video.mp4", "thumb_path": folder / "thumb.jpg"}
