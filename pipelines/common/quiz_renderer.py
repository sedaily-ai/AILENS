"""오프라인 경제 모의고사 시안. 승인한 기사 문안·카드 PNG·문제 JSON만 입력받는다."""
from __future__ import annotations

from datetime import date
from functools import lru_cache
import math
from pathlib import Path
import subprocess
import tempfile
import wave

from PIL import Image, ImageDraw, ImageFont
import numpy as np

W, H, FPS, SECONDS = 1080, 1920, 30, 39
ASSETS = Path(__file__).resolve().parent / "quiz"
FONTS = ASSETS / "fonts"
if not FONTS.is_dir():
    FONTS = Path(__file__).resolve().parents[2] / "apps/mobile/assets/fonts"
INK, RED, SOFT, PALE = "#19212a", "#ce2336", "#626b76", "#abb0b6"
SERIF, BOLD, REG = "NotoSerifKR-Bold.ttf", "Pretendard-Bold.otf", "Pretendard-Regular.otf"


def load_exam(article, exam):
    if not article["key"].isdigit() or len(article["key"]) != 8:
        raise ValueError("8자리 원문 번호 필요")
    stamp = date.fromisoformat(article["date"])
    questions = exam["questions"]
    if len(questions) != 4:
        raise ValueError("4문항 필요")
    for q in questions:
        opts = q["choices"]
        if (
            len(opts) not in (2, 3)
            or len(set(opts)) != len(opts)
            or q["answer"] not in range(1, len(opts) + 1)
            or (len(opts) == 2 and opts != ["O", "X"])
            or not all(s.strip() for s in opts)
        ):
            raise ValueError("선택지 또는 정답 오류")
        if not q["evidence"] or q["evidence"] not in article["content"]:
            raise ValueError("원문 근거 누락")
        if not all(q[k].strip() for k in ("prompt", "fact", "detail")) or len(q["prompt"].splitlines()) > 3:
            raise ValueError("질문은 세 줄까지")
    return stamp.strftime("%Y. %m. %d") + " (" + "월화수목금토일"[stamp.weekday()] + ")"


def limit(p):
    return max(0.0, min(1.0, p))


def ease(p):
    return 1 - (1 - limit(p)) ** 3


@lru_cache(48)
def font(f, size):
    return ImageFont.truetype(str(FONTS / f), size)


@lru_cache(180)
def lettering(value, size, face, color, width):
    f = font(face, size)
    x, y, r, b = f.getbbox(value)
    if r - x > width:
        raise ValueError(f"문안 폭 초과 {value} ({r-x} > {width})")
    img = Image.new("RGBA", (r - x + 6, b - y + 6))
    ImageDraw.Draw(img).text((3 - x, 3 - y), value, font=f, fill=color)
    return img


def place(im, layer, x, y, p=1):
    if p <= 0:
        return
    mask = layer.getchannel("A")
    if p < 1:
        mask = mask.point(lambda a: round(a * p))
    im.paste(layer, (round(x), round(y)), mask)


def text(im, value, x, y, size, face=BOLD, color=INK, width=892, center=True, p=1):
    layer = lettering(value, size, face, color, width)
    place(im, layer, x - layer.width / 2 if center else x - 3, y - layer.height / 2 + 20 * (1 - p), p)


def circle(d, x, y, rx, ry, p=1, width=7):
    # 두께와 기울기가 조금씩 달라지는 채점 펜 궤적
    prev = None
    for i in range(round(210 * limit(p))):
        t = -1.96 + i * 0.033
        u = rx * math.cos(t) + 3 * math.sin(3 * t)
        v = ry * math.sin(t) + 1.9 * math.cos(5 * t) - u * 0.028
        loc = (round(x + u), round(y + v))
        if prev:
            d.line([prev, loc], fill=RED, width=round(width + 1.6 * math.cos(t * 2)))
        prev = loc


def underline(d, x, y, length, p):
    if p > 0:
        d.line(
            [
                (x + i, y + round(2 * math.sin(i / 89) - i * 0.007))
                for i in range(int(length * limit(p)) + 1)
            ],
            RED,
            6,
        )


@lru_cache(2)
def paper(ruled):
    y, x = np.ogrid[-1 : 1 : H * 1j, -1 : 1 : W * 1j]
    shade = 7 * (x * x + y * y) + np.random.default_rng(11).normal(0, 1.65, (H, W))
    im = Image.fromarray(np.clip([251, 249, 242] - shade[:, :, None], 0, 255).astype("uint8"))
    d = ImageDraw.Draw(im)
    if ruled:
        for j in range(294, 1690, 57):
            d.line((92, j, 988, j), "#dce3e8", 1)
    for m, col, lw in [(0, "#3d4952", 3), (10, "#8f999e", 2)]:
        d.rectangle((44 + m, 60 + m, 1036 - m, 1860 - m), outline=col, width=lw)
    return im


def page(label):
    im = paper(True).copy()
    d = ImageDraw.Draw(im)
    text(im, label, 92, 158, 33, BOLD, SOFT, center=False, width=760)
    d.line((92, 225, 988, 225), INK, 4)
    return im


def cover(stamp, key, subject, t):
    im = paper(True).copy()
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((94, 151, 439, 221), 10, outline=INK, width=3)
    text(im, stamp, 266, 186, 34)
    text(im, "AI LENS", 883, 187, 44)
    text(im, "오늘의 경제", 540, 478, 126, SERIF, p=ease(t / 0.36))
    text(im, "뉴스 모의고사", 540, 649, 109, SERIF, p=ease((t - 0.12) / 0.38))
    underline(d, 332, 741, 483, (t - 0.35) / 0.43)
    text(im, subject, 540, 870, 54, SERIF, p=ease((t - 0.25) / 0.45))
    text(im, "몇 문제나 맞힐 수 있을까요?", 540, 957, 49, REG, p=ease((t - 0.38) / 0.4))
    text(im, "수  험  번  호", 540, 1138, 31, BOLD, SOFT)
    for j, val in enumerate(key):
        x = 218 + 92 * j
        d.rounded_rectangle((x - 41, 1185, x + 41, 1273), 5, "#fffef9", INK, 3)
        text(im, val, x, 1229, 55, SERIF, p=ease((t - 0.4 - j * 0.14) / 0.14))
    text(im, "제 1 교시     ·     총 4문제     ·     선택 시간 3초", 540, 1396, 33, BOLD, SOFT)
    text(im, "마지막에 정답을 한 번 더 확인하세요", 540, 1476, 36, BOLD, RED, p=ease((t - 1.5) / 0.3))
    return im


def question(q, i, t, subject):
    im = page("경제 모의고사    ·    " + subject)
    d = ImageDraw.Draw(im)
    label = "빈칸에 들어갈 원문 표현은?" if "____" in q["prompt"] else "Q U E S T I O N"
    text(im, label, 92, 318, 31, BOLD, RED, center=False)
    text(im, str(i), 134, 425, 114, SERIF)
    d.line((198, 382, 198, 471), "#c6cdd2", 4)
    for j, line in enumerate(q["prompt"].splitlines()):
        text(im, line, 230, 409 + 82 * j, 57, SERIF, width=771, center=False, p=ease((t - 0.07 * j) / 0.25))
    opts = q["choices"]
    ox = opts == ["O", "X"]
    a = q["answer"]
    for j, val in enumerate(opts, 1):
        x, y = 155, (817 if not ox else 857) + (j - 1) * 173
        fade = ease((t - 0.25 - 0.16 * (j - 1)) / 0.21)
        col = PALE if t >= 4 and a != j else INK
        if fade > 0:
            d.ellipse((x - 32, y - 32, x + 32, y + 32), outline=col, width=3)
            text(im, str(j), x, y, 38, BOLD, col, p=fade)
        text(im, val, 244, y, 74 if ox else 61, BOLD if ox else REG, col, width=484, center=False, p=fade)
        if t >= 4 and a == j:
            span = 420 if ox else max(422, 230 + int(font(REG, 61).getlength(val)))
            circle(d, 92 + span / 2, y, span / 2, 66, (t - 4) / 0.32)
            text(im, "정답!", span + 130, y - 25, 50, BOLD, RED, center=False, p=ease((t - 4.22) / 0.22))
    d.ellipse((880, 103, 982, 205), outline="#d0d5d9", width=8)
    if 1 <= t < 4:
        d.arc((880, 103, 982, 205), -90, 270 - (t - 1) * 120, RED, 9)
        text(im, str(4 - int(t)), 931, 154, 53, BOLD, RED)
    if t >= 4.26:
        p = ease((t - 4.26) / 0.25)
        y = 1284 + int((1 - p) * 55)
        d.rounded_rectangle((92, y, 988, y + 258), 20, "#fffefb", RED, 3)
        text(
            im,
            ("정답   " + (opts[a - 1] if ox else str(a) + "번")),
            132,
            y + 46,
            34,
            BOLD,
            RED,
            center=False,
            p=p,
        )
        text(im, q["fact"], 540, y + 122, 52, SERIF, width=859, p=p)
        text(im, q["detail"], 540, y + 203, 38, BOLD, SOFT, width=867, p=p)
    text(im, "AI LENS", 92, 1661, 34, center=False)
    text(im, f"0{i}    /    04", 887, 1661, 32, BOLD, SOFT)
    return im


def score(questions, t):
    im = page("경제 모의고사    ·    정답표")
    d = ImageDraw.Draw(im)
    text(im, "정답을 맞춰 보세요", 540, 464, 73, SERIF)
    for i, q in enumerate(questions):
        x = 216 + i * 216
        text(im, f"문항 {i+1}", x, 698, 39, BOLD, SOFT)
        a = q["answer"]
        key = q["choices"][a - 1] if len(q["choices"]) == 2 else str(a)
        p = (t - 0.18 - 0.34 * i) / 0.25
        text(im, key, x, 825, 68, SERIF, p=ease(p))
        circle(d, x, 825, 89, 89, p)
    text(im, "몇 문제 맞히셨나요?", 540, 1124, 76, SERIF, p=ease((t - 1.57) / 0.3))
    text(im, "한 문제에 25점, 모두 맞히면 100점", 540, 1252, 43, REG, SOFT, p=ease((t - 1.75) / 0.28))
    if t > 2.2:
        stamp = Image.new("RGBA", (460, 176))
        for j in [5, 16]:
            ImageDraw.Draw(stamp).rounded_rectangle(
                (j, j, 459 - j, 175 - j), 13, outline=RED, width=8 if j == 5 else 3
            )
        text(stamp, "채점 완료", 230, 88, 78, BOLD, RED)
        p = ease((t - 2.2) / 0.12)
        stamp = stamp.rotate(10, expand=True, resample=Image.Resampling.BICUBIC)
        stamp = stamp.resize(tuple(round(x * (1.35 - 0.35 * p)) for x in stamp.size))
        place(im, stamp, 695 - stamp.width / 2, 1467 - stamp.height / 2, p)
    return im


def closing(card, key, t):
    im = page("경제 모의고사    ·    해설")
    text(im, "한 장으로 복습하기", 540, 341, 66, SERIF, p=ease(t / 0.4))
    p = ease((t - 0.17) / 0.55)
    y = 465 + round((1 - p) * 160)
    if p:
        d = ImageDraw.Draw(im)
        d.rectangle((131, y + 15, 979, y + 1072), "#d8d4c9")
        d.rectangle((118, y, 962, y + 1055), "#fffefb", "#222f3b", 3)
        im.paste(card, (120, y + 2))
    text(im, "서울경제 원문에서 자세히 읽어보세요", 540, 1613, 42, BOLD, INK, p=ease((t - 1.05) / 0.4))
    text(im, "sedaily.com/article/" + key, 540, 1698, 44, BOLD, RED, p=ease((t - 1.25) / 0.4))
    return im


def frame(t, article, exam, stamp, card):
    if t < 4:
        return cover(stamp, article["key"], exam["subject"], t)
    if t < 28:
        i = int((t - 4) // 6)
        return question(exam["questions"][i], i + 1, t - 4 - i * 6, exam["subject"])
    if t < 32:
        return score(exam["questions"], t - 28)
    return closing(card, article["key"], t - 32)


def effects(path):
    # 짧은 종이 마찰음, 필기음, 타이머와 채점 도장. 외부 녹음·TTS 없음.
    rate = 48000
    buf = np.zeros(SECONDS * rate)
    rng = np.random.default_rng(20261230)

    def sound(start, kind, seconds):
        t = np.arange(int(rate * seconds)) / rate
        p = t / seconds
        noise = rng.normal(size=len(t))
        rub = np.convolve(noise, np.ones(7) / 7, mode="same")
        if kind == "pencil":
            signal = (noise - rub) * 0.034 * np.sin(math.pi * p) ** 0.6 * (0.75 + 0.25 * np.sin(29 * p))
        elif kind == "page":
            signal = 0.16 * rub * (np.sin(math.pi * p) ** 2) * (0.7 + 0.3 * np.cos(18 * p))
        else:
            hz = 115 if kind == "stamp" else 1270
            signal = (0.42 * np.sin(2 * math.pi * hz * t) + 0.33 * rub) * np.exp(-6 * p)
            if kind != "stamp":
                signal *= 0.35
        k = int(start * rate)
        buf[k : k + len(t)] += signal * np.minimum(1, t * 1000)

    for i in range(8):
        sound(0.4 + 0.14 * i, "tap", 0.052)
    sound(0.35, "pencil", 0.4)
    for i in range(4):
        at = 4 + i * 6
        sound(at - 0.1, "page", 0.28)
        for j in (1, 2, 3):
            sound(at + j, "tap", 0.083)
        sound(at + 4, "pencil", 0.32)
        sound(at + 4.32, "stamp", 0.12)
        sound(28.18 + 0.34 * i, "pencil", 0.25)
    sound(27.91, "page", 0.28)
    sound(30.28, "stamp", 0.25)
    sound(32.04, "page", 0.46)
    with wave.open(str(path), "wb") as f:
        f.setparams((1, 2, rate, len(buf), "NONE", ""))
        f.writeframes((buf.clip(-0.95, 0.95) * 32767).astype("<i2").tobytes())


def render(article, exam, card_path, out, *, lounge=False):
    stamp = load_exam(article, exam)
    if not card_path.name.startswith(article["key"] + "-card-"):
        raise ValueError("기사와 복습 카드 불일치")
    with Image.open(card_path) as original:
        if original.size != (1024, 1280):
            raise ValueError("복습 카드 비율 확인")
        card = original.convert("RGB").resize((840, 1050), Image.Resampling.LANCZOS)
    # 본 렌더 전에 문안 길이를 모두 검사한다.
    for at in [3, 9, 15, 21, 27, 31, 35]:
        frame(at, article, exam, stamp, card)
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        wav = Path(temp) / "effects.wav"
        video = Path(temp) / "exam.mp4"
        if lounge:
            # 39초 원본 시안에서 만든 효과음 포함 믹스를 그대로 쓴다.
            wav = ASSETS / "lounge.m4a"
        else:
            effects(wav)
        args = [
            "ffmpeg",
            "-loglevel",
            "error",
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
            str(wav),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "17",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "copy" if lounge else "aac",
            "-movflags",
            "+faststart",
            str(video),
        ]
        with subprocess.Popen(args, stdin=subprocess.PIPE) as proc, proc.stdin:
            for i in range(SECONDS * FPS):
                proc.stdin.write(frame(i / FPS, article, exam, stamp, card).tobytes())
            proc.stdin.close()
            if proc.wait():
                raise RuntimeError("영상 인코딩 실패")
        video.replace(out)
