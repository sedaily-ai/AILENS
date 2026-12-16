"""포즈 PNG → 공통 여백 잘라내기 + WebP. 사용: python3 crop.py <출력폴더> <너비> <이름:파일> ...
같은 묶음은 합집합 박스로 잘라서 포즈를 바꿔도 크기·발 위치가 같게 유지한다."""
import os
import sys

from PIL import Image

out_dir, width = sys.argv[1], int(sys.argv[2])
items = [a.split(":") for a in sys.argv[3:]]
ims = [(n, Image.open(p).convert("RGBA")) for n, p in items]
boxes = [im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox() for _, im in ims]
x0 = min(b[0] for b in boxes)
y0 = min(b[1] for b in boxes)
x1 = max(b[2] for b in boxes)
y1 = max(b[3] for b in boxes)
pad = 8
box = (max(0, x0 - pad), max(0, y0 - pad), min(1024, x1 + pad), min(1024, y1 + pad))
os.makedirs(out_dir, exist_ok=True)
for n, im in ims:
    c = im.crop(box)
    h = round(c.height * width / c.width)
    c = c.resize((width, h), Image.LANCZOS)
    path = os.path.join(out_dir, f"{n}.webp")
    c.save(path, "WEBP", quality=88, method=6)
    print(path, c.size, os.path.getsize(path) // 1024, "KB")
print("box", box)
