"""시간대 장면 x 형태 활동 조합 이미지 생성. 사용: python3 combo.py <장면> [형태 ...]
결과: ./out/combo-<장면>-<형태>.png (투명 배경). 기준 이미지는 base.png(후보 2)와 ref.jpeg."""
import base64
import json
import os
import sys
import urllib.error
import urllib.request
import uuid

import boto3

MODEL = "gpt-image-2.5-sunburst"
SECRET = "ai-labs/openai-webtoon-image"
URL = "https://api.openai.com/v1/images/edits"
HERE = os.path.dirname(os.path.abspath(__file__))

SCENE = {
    "walk": "It is a bright MORNING COMMUTE: the penguin walks briskly mid-step to work with a peach-colored messenger bag on its shoulder, a small soft sun glow and a few speed lines behind it.",
    "lunch": "It is LUNCH BREAK: the penguin stands relaxed with a big sandwich with one bite taken in one flipper, a tiny warm sparkle nearby.",
    "commute": "It is the EVENING COMMUTE HOME on a train: the penguin stands holding a coral hanging subway hand strap ring with one flipper, a peach messenger bag on its shoulder, warm orange evening glow feeling.",
    "bed": "It is BEFORE SLEEP: the penguin sits up in a cozy bed with a pastel blue star-patterned blanket and a pillow, a small crescent moon and a star floating nearby, soft sleepy night feeling. Show the whole bed.",
}
FORM = {
    "text": "While doing this it is READING a newspaper (white paper, bold headline bar, gray abstract text lines, NO readable letters) held with the free flipper, calm round dark eyes looking at the paper.",
    "comic": "While doing this it is LAUGHING out loud at a webtoon on a smartphone (screen shows colorful comic panels, NO readable text), happy closed laughing eyes, wide open red mouth, a tiny tear of joy.",
    "sound": "While doing this it is LISTENING to music, wearing large coral over-ear headphones on top of the beanie, eyes closed in a relaxed happy way, a few simple floating pastel music notes around it.",
    "video": "While doing this it is WATCHING a video on a landscape tablet (dark navy screen with a bright blue bar chart, a round play icon and a thin progress bar, NO readable text), wide curious sparkly round eyes.",
}
HEAD = "Using the penguin mascot in the first reference image EXACTLY as the character (same face shape, same blue striped knit beanie with white pom-pom, same blue and white striped shirt, same big yellow bow tie, same dark gray flippers, same orange feet, same flat 2D vector style with no outlines), draw a new scene.\n\n"
TAIL = "\n\nThree-quarter view facing slightly right, the whole character visible with margin.\nStyle: clean flat vector mascot, solid color fills, soft two-tone shading, NO outlines, NO 3D look, NO text or letters anywhere, no purple. Transparent background, no ground shadow, centered with margin."


def key() -> str:
    sm = boto3.Session(profile_name="yeonggwang", region_name="us-east-1").client("secretsmanager")
    return json.loads(sm.get_secret_value(SecretId=SECRET)["SecretString"])["OPENAI_API_KEY"]


def multipart(fields: dict, files: list) -> tuple:
    b = uuid.uuid4().hex
    out = b""
    for k, v in fields.items():
        out += f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    for name, path in files:
        mime = "image/png" if path.endswith(".png") else "image/jpeg"
        out += f'--{b}\r\nContent-Disposition: form-data; name="{name}"; filename="{os.path.basename(path)}"\r\nContent-Type: {mime}\r\n\r\n'.encode()
        out += open(path, "rb").read() + b"\r\n"
    out += f"--{b}--\r\n".encode()
    return out, f"multipart/form-data; boundary={b}"


def main() -> None:
    scene = sys.argv[1]
    forms = sys.argv[2:] or list(FORM)
    k = key()
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    for form in forms:
        prompt = HEAD + "Scene: " + SCENE[scene] + " " + FORM[form] + TAIL
        fields = {"model": MODEL, "prompt": prompt, "n": "1", "size": "1024x1024", "quality": "high", "background": "transparent", "output_format": "png"}
        body, ctype = multipart(fields, [("image[]", os.path.join(HERE, "base.png")), ("image[]", os.path.join(HERE, "ref.jpeg"))])
        req = urllib.request.Request(URL, data=body, headers={"Authorization": f"Bearer {k}", "Content-Type": ctype})
        try:
            with urllib.request.urlopen(req, timeout=400) as res:
                data = json.loads(res.read())
        except urllib.error.HTTPError as e:
            print("FAIL", scene, form, e.code, e.read().decode("utf-8", "replace")[:300])
            continue
        p = os.path.join(HERE, "out", f"combo-{scene}-{form}.png")
        open(p, "wb").write(base64.b64decode(data["data"][0]["b64_json"]))
        print("saved", p)


main()
