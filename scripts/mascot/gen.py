"""펭귄 캐릭터 이미지 생성 — 참조 이미지(ref.jpeg)를 넣어 같은 캐릭터를 뽑는다.
사용: python3 gen.py <이름> <참조파일들(쉼표)> <프롬프트 파일> [n]
결과: ./out/<이름>_<번호>.png (배경 투명). 키는 Secrets Manager에서 읽고 출력하지 않는다."""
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
    name, refs, prompt_file = sys.argv[1], sys.argv[2].split(","), sys.argv[3]
    n = sys.argv[4] if len(sys.argv) > 4 else "1"
    prompt = open(os.path.join(HERE, prompt_file), encoding="utf-8").read()
    fields = {"model": MODEL, "prompt": prompt, "n": n, "size": "1024x1024", "quality": "high", "background": "transparent", "output_format": "png"}
    body, ctype = multipart(fields, [("image[]", os.path.join(HERE, r)) for r in refs])
    req = urllib.request.Request(URL, data=body, headers={"Authorization": f"Bearer {key()}", "Content-Type": ctype})
    try:
        with urllib.request.urlopen(req, timeout=400) as res:
            data = json.loads(res.read())
    except urllib.error.HTTPError as e:
        print("FAIL", e.code, e.read().decode("utf-8", "replace")[:500])
        sys.exit(1)
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    for i, d in enumerate(data["data"], 1):
        p = os.path.join(HERE, "out", f"{name}_{i}.png")
        open(p, "wb").write(base64.b64decode(d["b64_json"]))
        print("saved", p)
    print("usage", json.dumps(data.get("usage")))


main()
