"""Lambda 배포용 zip을 만든다 — lambda_function.py + Pillow(Linux x86_64, Python 3.12 휠) + Pretendard 글꼴 + 서울경제 로고.

    python pipelines/instagram_seoul_economic/build_zip.py
    # → pipelines/instagram_seoul_economic/build/function.zip

instagram_auto/build_zip.py와 같은 방식(Windows에서도 Docker 없이, zipfile로 압축).
글꼴은 저장소 파일을 그대로 복사하고, 서울경제 로고는 이 폴더의 sedaily-logo-white.png를 쓴다.
"""
from __future__ import annotations

import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BUILD = HERE / "build"
PKG = BUILD / "pkg"
FONT_DIR = ROOT / "apps" / "mobile" / "assets" / "fonts"
FONTS = ["Pretendard-ExtraBold.otf", "Pretendard-SemiBold.otf"]   # 제목 / 날짜
EXTRA_FONT_DIR = ROOT / "pipelines" / "_fonts"
EXTRA_FONTS = ["NotoSansCJKkr-Black-hanja.otf"]   # 제목 속 한자만(12/1, OFL — _fonts/README.md)
LOGO = HERE / "sedaily-logo-white.png"   # sedaily.com 로고 SVG(흰색)+S 아이콘(favicon-228.png)을 합쳐 만든 것


def main() -> None:
    shutil.rmtree(BUILD, ignore_errors=True)
    (PKG / "fonts").mkdir(parents=True)
    wheels = BUILD / "wheels"
    subprocess.run([sys.executable, "-m", "pip", "download", "pillow", "--platform", "manylinux2014_x86_64",
                    "--only-binary=:all:", "--python-version", "3.12", "--implementation", "cp",
                    "--no-deps", "-q", "-d", str(wheels)], check=True)
    for whl in wheels.glob("*.whl"):
        with zipfile.ZipFile(whl) as z:
            z.extractall(PKG)
    shutil.copy2(HERE / "lambda_function.py", PKG / "lambda_function.py")
    shutil.copy2(HERE / "page.html", PKG / "page.html")               # 직접 올리기 화면(Function URL GET /)
    for f in FONTS:
        shutil.copy2(FONT_DIR / f, PKG / "fonts" / f)
    for f in EXTRA_FONTS:
        shutil.copy2(EXTRA_FONT_DIR / f, PKG / "fonts" / f)
    shutil.copy2(LOGO, PKG / "sedaily-logo-white.png")

    out = BUILD / "function.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(PKG.rglob("*")):
            if p.is_file():
                z.write(p, p.relative_to(PKG).as_posix())
    print(f"{out} ({out.stat().st_size / 1024 / 1024:.1f} MB)")


if __name__ == "__main__":
    main()
