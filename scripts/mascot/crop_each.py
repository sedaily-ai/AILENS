"""조합 이미지 16장을 각각 자기 박스로 잘라 WebP로 저장. 사용: python3 crop_each.py <출력폴더> <너비>"""
import os
import sys

from PIL import Image

out_dir, width = sys.argv[1], int(sys.argv[2])
os.makedirs(out_dir, exist_ok=True)
for s in ["walk", "lunch", "commute", "bed"]:
    for f in ["text", "comic", "sound", "video"]:
        im = Image.open(f"out/combo-{s}-{f}.png").convert("RGBA")
        b = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        pad = 8
        c = im.crop((max(0, b[0] - pad), max(0, b[1] - pad), min(1024, b[2] + pad), min(1024, b[3] + pad)))
        h = round(c.height * width / c.width)
        c = c.resize((width, h), Image.LANCZOS)
        p = os.path.join(out_dir, f"combo-{s}-{f}.webp")
        c.save(p, "WEBP", quality=86, method=6)
        print(f"{s}-{f}", c.size, os.path.getsize(p) // 1024, "KB")
