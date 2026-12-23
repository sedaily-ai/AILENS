"""세로 퀴즈 장면. 원본 컷은 고정하고 진행자의 시선·입·팔과 정답 표시를 움직인다."""
from __future__ import annotations

import math
import re
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

from quiz_plan import MODES

W, H, X, FPS = 1080, 1920, 504, 30
INK, PAPER, LIME, SKY, GOLD = "#101329", "#fffcf4", "#e3ff52", "#9cdfff", "#ffcb66"
FONT = Path(__file__).resolve().parent / "public/fonts/NotoSansKR-800.ttf"


@lru_cache(80)
def _font(size):
    return ImageFont.truetype(str(FONT), size)


def _wrap(text, size, width):
    lines = []
    for word in text.split():
        if lines and _font(size).getlength(lines[-1] + " " + word) <= width:
            lines[-1] += " " + word
        else:
            lines.append(word)
    return lines


@lru_cache(100)
def label(text, size, width, rows, color):
    for pt in range(size, 20, -2):
        lines = _wrap(text, pt, width)
        if 0 < len(lines) <= rows and max(_font(pt).getlength(s) for s in lines) <= width:
            break
    else:
        raise ValueError("자막 폭 초과")
    f = _font(pt)
    gap = round(pt * 1.22)
    img = Image.new("RGBA", (width + 8, gap * len(lines)))
    d = ImageDraw.Draw(img)
    for i, s in enumerate(lines):
        x0, y0, x1, y1 = f.getbbox(s)
        d.text(((img.width - x1 - x0) / 2, i * gap + (gap - y1 - y0) / 2), s, color, font=f)
    return img


def put(im, x, y, img):
    im.paste(img, (round(x - img.width / 2), round(y - img.height / 2)), img)


def text(im, x, y, line, size, width, rows=1, color=PAPER):
    put(im, x, y, label(line, size, width, rows, color))


def _ease(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


@lru_cache(128)
def host(pose, mouth, blink, lift):
    """모자와 줄무늬 셔츠, 나비넥타이를 착용한 펭귄 진행자."""
    q = Image.new("RGBA", (480, 480))
    d = ImageDraw.Draw(q)
    blue, orange = "#165bdb", "#ffa327"
    happy = pose == "reveal"
    for x in (143, 239):
        d.ellipse((x, 395, x + 98, 447), orange, INK, 7)
    for side in (-1, 1):
        rise = 52 if happy or (pose in ("pick", "link") and side == 1) else -26
        ax, ay = 240 + side * 177, 310 - rise - lift
        d.line((240 + side * 108, 340, ax, ay), PAPER, 79)
        d.ellipse((ax - 39, ay - 39, ax + 39, ay + 39), PAPER)
        d.line((240 + side * 108, 340, ax, ay), INK, 66)
        d.ellipse((ax - 33, ay - 33, ax + 33, ay + 33), INK)
        if pose in ("pick", "link") and side == 1:
            d.line((ax, ay, 460, ay - 95), GOLD, 10)
            d.ellipse((444, ay - 111, 476, ay - 79), LIME)
    d.rounded_rectangle((102, 151, 378, 427), 120, INK, PAPER, 7)
    d.rounded_rectangle((137, 276, 343, 419), 58, PAPER)
    for i in range(3):
        d.rounded_rectangle((140, 332 + i * 28, 340, 345 + i * 28), 7, blue)
    d.ellipse((69, 66, 411, 354), INK, PAPER, 7)
    for x in (104, 193):
        d.ellipse((x, 138, x + 183, 326), PAPER)
    d.ellipse((138, 179, 342, 336), PAPER)
    for x in (178, 302):
        if happy or blink:
            d.arc((x - 21, 216, x + 21, 251), 185, 355, INK, 10)
        else:
            x += 8 if pose == "pick" else 3
            r = 21 if pose in ("hook", "link") else 17
            d.ellipse((x - r, 221 - r, x + r, 232 + r), INK)
            d.ellipse((x - 11, 210, x + 2, 223), PAPER)
            d.ellipse((x + 5, 227, x + 10, 232), PAPER)
    for x in (136, 344):
        d.ellipse((x - 20, 251, x + 20, 272), "#ff9d95")
    d.polygon([(202, 260), (240, 247), (278, 260), (240, 282 + mouth)], "#ed781d")
    if mouth:
        d.polygon([(208, 262), (272, 262), (240, 266 + mouth)], "#833743")
    d.polygon([(202, 260), (240, 243), (278, 260)], GOLD)
    d.pieslice((76, 38, 404, 270), 180, 360, blue, PAPER, 6)
    for x in (192, 240, 288):
        d.line((240 + (x - 240) * 0.6, 58, x, 134), "#4887f8", 6)
    d.ellipse((204, 9, 276, 75), PAPER, INK, 6)
    d.rounded_rectangle((59, 118, 421, 177), 24, blue, PAPER, 6)
    for y in (137, 152):
        d.line((75, y, 405, y), PAPER, 6)
    d.polygon([(177, 309), (240, 332), (303, 309), (303, 368), (240, 344), (177, 368)], GOLD)
    d.ellipse((221, 319, 259, 355), orange)
    return q.resize((296, 296), Image.Resampling.LANCZOS)


def _background(mode, date):
    bg = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(bg)
    for y in range(H):
        u = math.exp(-(((y - 902) / 590) ** 2))
        d.line((0, y, W, y), (15 + int(18 * u), 16 + int(16 * u), 34 + int(43 * u)))
    for x in range(24, W, 48):
        for y in range(300, 1480, 48):
            d.ellipse((x, y, x + 2, y + 2), "#4a4972")
    text(bg, 155, 188, "LENS", 50, 155)
    d.line((259, 165, 259, 214), "#918caa", 2)
    text(bg, 473, 188, "펭귄의 경제 실험실", 45, 391)
    d.rounded_rectangle((714, 149, 924, 228), 39, LIME)
    text(bg, 819, 188, MODES[mode], 35, 192, color=INK)
    text(bg, X, 1589, f"서울경제신문   {date}    /    AI 음성", 32, 805, color="#bdb7da")
    return bg


def _panel(file, size):
    with Image.open(file) as original:
        pic = ImageOps.fit(original.convert("RGB"), size, method=Image.Resampling.LANCZOS)
    mask = Image.new("L", pic.size)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, pic.width - 1, pic.height - 1), 34, 255)
    pic.putalpha(mask)
    return pic


def _options(im, quiz, local):
    d = ImageDraw.Draw(im)
    for j, choice in enumerate(quiz["choices"]):
        y = 887 + j * 154
        if local < 0.36 * j:
            continue
        offset = round((1 - _ease((local - 0.36 * j) / 0.24)) * 70)
        d.rounded_rectangle((80 + offset, y - 68, 926 + offset, y + 68), 28, "#292b52", "#9fa5df", 3)
        d.ellipse((108 + offset, y - 43, 194 + offset, y + 43), PAPER)
        text(im, 151 + offset, y, "AB"[j], 52, 74, color=INK)
        text(im, 548 + offset, y, choice, 46, 667, 2)


def _answer(im, quiz, local):
    d = ImageDraw.Draw(im)
    correct = quiz["correct"]
    d.rounded_rectangle((79, 925, 928, 1091), 32, LIME)
    text(im, 194, 1007, "정답 " + "AB"[correct], 46, 182, color=INK)
    d.line((305, 961, 305, 1054), "#8eaa16", 3)
    text(im, 609, 1007, quiz["choices"][correct], 46, 564, 2, INK)
    for j in range(18):
        t = local - 0.04 * (j % 6)
        if 0 < t < 1.1:
            y = 968 - (700 + j % 3 * 96) * t + 830 * t * t
            x = 503 + (-1) ** j * (110 + 120 * t + 17 * j)
            d.line((x, y, x + 12 * math.sin(t * 11 + j), y + 16), (GOLD, SKY, LIME)[j % 3], 8)


def _boards(im, elapsed):
    """같은 크기의 칩을 같은 간격으로 놓아 남는 모서리를 설명한다. 개수나 수율은 표시하지 않는다."""
    d = ImageDraw.Draw(im)
    for j, x in enumerate((279, 726)):
        y = 594
        text(im, x, 335, ["원형 웨이퍼", "사각 패널"][j], 48, 388, color=(SKY, GOLD)[j])
        for depth, color in [(24, "#23395c"), (14, "#6682ad"), (0, "#b2caeb")]:
            box = x - 199, y - 172 + depth, x + 199, y + 172 + depth
            if j:
                d.rounded_rectangle(box, 21, color, PAPER, 3)
            else:
                d.ellipse(box, color, PAPER, 3)
        for row in range(4):
            for col in range(4):
                corner = row in (0, 3) and col in (0, 3)
                a, b = x + (col - 1.5) * 86, y + (row - 1.5) * 73
                if corner:
                    if not j:
                        continue
                    t = elapsed - 0.7 - (row // 3 * 2 + col // 3) * 0.46
                    if t < 0:
                        continue
                    b -= 82 * (1 - _ease(t / 0.32))
                d.rounded_rectangle((a - 39, b - 33, a + 39, b + 35), 7, INK)
                d.rounded_rectangle(
                    (a - 34, b - 30, a + 34, b + 27), 4, "#885122" if corner else "#1661aa", GOLD, 2
                )
                for k in range(3):
                    d.rectangle((a - 24 + k * 18, b - 18, a - 12 + k * 18, b + 15), LIME if corner else SKY)
    text(im, X, 852, "배치 원리를 설명하는 모형", 33, 790, color="#cbc7e8")


def _housing(im, elapsed):
    d = ImageDraw.Draw(im)
    r = _ease((elapsed - 0.48) / 1.55)
    for j, x in enumerate((290, 717)):
        c = (SKY, GOLD)[j]
        d.rounded_rectangle((x - 190, 357, x + 190, 815), 28, "#24264b", c, 4)
        text(im, x, 436, ("전세", "월세")[j], 63, 289, color=c)
    x, y = 290 + 427 * r, 669 - math.sin(r * math.pi) * 112
    d.rounded_rectangle((x - 83, y - 68, x + 83, y + 79), 12, PAPER)
    d.polygon([(x - 114, y - 43), (x, y - 146), (x + 114, y - 43)], SKY if r < 0.55 else GOLD)
    d.rectangle((x - 23, y + 5, x + 23, y + 79), "#47448b")
    text(im, X, 868, "계약 유형을 바꾼 모형 예시", 33, 790, color="#cbc7e8")


def _stage(im, mode, quiz, cut, images, local, headline):
    role, n = cut["role"], cut["panel"]
    if role == "pick":
        text(im, X, 511, quiz["question"], 68, 837, 3)
        _options(im, quiz, local)
        return
    if role == "reveal":
        question = quiz["question"]
        number = re.search(r"\d[\d,.]*\s*(?:조|억|만)?\s*(?:원|명|건|%|배|개|대)", question)
        if mode == "experiment" and "사각 패널" in question and "웨이퍼" in quiz["answer"]:
            _boards(im, local)
        elif mode == "scenario" and all(s in question for s in ("모형", "전세", "월세", "옮기")):
            _housing(im, local)
        elif mode == "number" and number:
            text(im, X, 374, number.group(), 105, 806, color=GOLD)
            put(im, X, 675, images[n, "small"])
        elif mode == "compare":
            put(im, 285, 610, images["before"])
            put(im, 726, 610, images["after"])
            text(im, 285, 408, "앞 장면", 46, 390, color=SKY)
            text(im, 726, 408, "정답의 단서", 46, 390, color=GOLD)
        else:
            put(im, X, 587, images[n, "full"])
        _answer(im, quiz, local)
        return
    put(im, X, 578, images[n, "full"])
    if role == "hook":
        text(im, X, 1003, headline, 61, 828, 2, LIME)
    elif role == "link":
        text(im, X, 989, "이어서 보기", 70, 816, color=LIME)
        text(im, X, 1087, "LENS  ·  펭귄 웹툰", 43, 770)
    else:
        number = re.search(r"\d[\d,.]*\s*(?:조|억|만)?\s*(?:원|명|건|%|배|개월|월|일|대)", cut["narration"])
        if number:
            text(im, X, 992, number.group(), 90, 820, color=GOLD)
        else:
            text(im, X, 1000, "기사 속으로" if role == "story" else "여기서 잠깐!", 62, 820, color=SKY)


def frames(plan, folder, date, levels):
    bg = _background(plan["mode"], date)
    headline = plan.get("title") or plan["quiz"]["question"]
    images = {}
    for cut in plan["cuts"]:
        n = cut["panel"]
        if cut["role"] == "reveal" and plan["mode"] == "compare":
            before = next(
                (c["panel"] for c in plan["cuts"] if c["role"] == "hook" and c["panel"] != n),
                1 if n != 1 else 2,
            )
            images["before"] = _panel(folder / f"컷{before}.png", (410, 274))
            images["after"] = _panel(folder / f"컷{n}.png", (410, 274))
        if cut["role"] == "reveal" and plan["mode"] == "number":
            images[n, "small"] = _panel(folder / f"컷{n}.png", (614, 410))
        if (n, "full") not in images:
            images[n, "full"] = _panel(folder / f"컷{n}.png", (858, 572))
    count = sum(c["duration"] for c in plan["cuts"]) * FPS
    frame = 0
    for cut in plan["cuts"]:
        role = cut["role"]
        base = bg.copy()
        d = ImageDraw.Draw(base)
        d.rounded_rectangle((320, 1172, 934, 1475), 45, PAPER)
        d.polygon([(325, 1261), (284, 1298), (335, 1311)], PAPER)
        text(base, 629, 1322, cut["narration"], 54, 560, 4, INK)
        if role not in ("pick", "reveal"):
            _stage(base, plan["mode"], plan["quiz"], cut, images, 0, headline)
        for n in range(cut["duration"] * FPS):
            t = n / FPS
            im = base.copy()
            if role in ("pick", "reveal"):
                _stage(im, plan["mode"], plan["quiz"], cut, images, t, headline)
            d = ImageDraw.Draw(im)
            jump = (82 if role == "reveal" else 23) * abs(math.sin(9 * t)) * math.exp(-t * 2.5)
            pose = role if role != "reveal" or t < 1.25 else "story"
            flap = 12 * round(math.sin(t * 8))
            beak = 11 * min(2, round(levels[frame] / 1300))
            sprite = host(pose, beak, frame % 86 in (80, 81, 82), flap)
            d.ellipse((90, 1442, 270, 1467), "#0b0d1f")
            put(im, 176, 1319 - jump + math.sin(t * 6) * 5, sprite)
            d.line((80, 1530, 926, 1530), "#48486b", 6)
            d.line((80, 1530, 80 + 846 * (frame + 1) / count, 1530), LIME, 6)
            frame += 1
            yield im
