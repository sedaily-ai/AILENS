"""장면 단위 길이 맞춤. 문장을 자르지 않고 과속이 필요하면 해당 영상은 포기한다."""
from __future__ import annotations

import math
import subprocess
import sys
import wave
from array import array
from pathlib import Path

RATE = 48000


def _pcm(data: bytes, *args: str) -> array:
    cmd = ["ffmpeg", "-v", "error", *args, "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-"]
    out = subprocess.run(cmd, input=data, capture_output=True, timeout=30, check=True)
    samples = array("h", out.stdout)
    if sys.byteorder != "little":
        samples.byteswap()
    return samples


def _fit(mp3: bytes, seconds: int) -> array:
    raw = _pcm(mp3, "-i", "-")
    # 합성 음성의 앞뒤 무음만 제거한다. 문장 사이의 의도된 쉼은 유지한다.
    block = RATE // 100
    active = [i for i in range(0, len(raw), block) if max(map(abs, raw[i : i + block])) > 220]
    if not active:
        raise ValueError("빈 음성")
    # 속도 조절 전에 0.3초가 넘는 단어 사이 무음을 줄인다.
    speech = array("h")
    start = max(0, active[0] - 4 * block)
    for left, right in zip(active, active[1:]):
        if right - left > 30 * block:
            speech.extend(raw[start : left + 9 * block])
            start = right - 7 * block
    speech.extend(raw[start : active[-1] + 8 * block])
    frames = seconds * RATE
    speed = len(speech) / (frames - 0.13 * RATE)
    if not 0.42 <= speed <= 1.42:
        raise ValueError(f"음성 길이 불일치 {speed:.2f}")
    adjusted = _pcm(
        speech.tobytes(),
        "-f",
        "s16le",
        "-ar",
        str(RATE),
        "-ac",
        "1",
        "-i",
        "-",
        "-af",
        f"atempo={max(.94, speed):.5f},highpass=f=70",
    )
    if not adjusted or len(adjusted) > frames:
        raise ValueError("내레이션 잘림 위험")
    gain = min(
        25000 / max(1, max(map(abs, adjusted))),
        4350 / max(1, math.sqrt(sum(x * x for x in adjusted) / len(adjusted))),
    )
    result = array("h", (round(x * gain) for x in adjusted))
    result.extend(array("h", [0]) * (frames - len(result)))
    return result


def _write(path, samples):
    with wave.open(str(path), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(samples.tobytes())


def _chime(samples, start, freq):
    for n in range(RATE // 4):
        t = n / RATE
        i = int(start * RATE) + n
        if i < len(samples):
            level = min(1, t * 260) * math.exp(-21 * t)
            samples[i] += round(2050 * math.sin(2 * math.pi * freq * t) * level)


def soundtrack(plan, work: Path):
    import openai_tts
    from webtoon_video import segments_match

    cuts = plan["cuts"]
    voice = array("h")
    for cut in cuts:
        for attempt in range(2):
            clip = openai_tts.synthesize(cut["narration"])
            try:
                voice.extend(_fit(clip, cut["duration"]))
                break
            except ValueError:
                if attempt:
                    raise
    path = work / "voice.wav"
    _write(path, voice)
    ok, _ = segments_match(path, [c["duration"] for c in cuts], [c["narration"] for c in cuts], work)
    if not ok:
        raise ValueError("음성 받아쓰기 대조 실패")
    for at, hz in [(0.02, 660), (2, 523), (2.37, 659), (5, 784), (5.12, 988), (5.24, 1175), (18, 659)]:
        _chime(voice, at, hz)
    _write(path, voice)
    return path
