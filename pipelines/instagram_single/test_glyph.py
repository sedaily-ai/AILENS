"""LENS 카드 제목 — 글꼴에 없는 글자(12/3, 서울경제 카드 "4㎿급" 네모 깨짐과 같은 코드). AWS·AI 호출 없음.

    python -m unittest pipelines/instagram_single/test_glyph.py
"""
import importlib.util
import os
import unittest
from pathlib import Path

from PIL import Image

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
_spec = importlib.util.spec_from_file_location("lens_glyph", HERE / "lambda_function.py")
lens = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(lens)
lens.FONT = ROOT / "apps" / "mobile" / "assets" / "fonts" / "Pretendard-ExtraBold.otf"     # 저장소 글꼴(배포 zip과 같은 파일)
lens.FONT_SEMI = ROOT / "apps" / "mobile" / "assets" / "fonts" / "Pretendard-SemiBold.otf"
lens.HANJA_FONT = ROOT / "pipelines" / "_fonts" / "NotoSansCJKkr-Black-hanja.otf"
lens.LOGO = ROOT / "service" / "frontend" / "public" / "icon-512.png"                     # build_zip.py가 lens-logo.png로 복사하는 파일


class GlyphTest(unittest.TestCase):
    def test_unit_symbols(self):
        self.assertEqual(lens.fit_hanja("4㎿급 CDU 내년 양산"), "4MW급 CDU 내년 양산")
        self.assertEqual(lens.fix_symbols("84㎡·10㎞·영하 5℃"), "84m²·10km·영하 5°C")
        self.assertEqual(lens.fit_hanja("현대차 中서 고백"), "현대차 중국서 고백")      # 한자 처리 그대로

    def test_missing_glyph(self):
        self.assertEqual(lens.missing_glyphs("4㎿급"), ["㎿"])
        self.assertEqual(lens.missing_glyphs("3.5% ↑ · ~ \"CDU\" 84m² °C"), [])
        with self.assertRaises(RuntimeError):
            lens.fit_hanja("주가 \U0001F600 급등")                                   # 이모지 등 목록에 없는 글자도 잡는다

    def test_make_image(self):
        photo = Image.new("RGB", (1200, 1500), "gray")
        with self.assertRaises(RuntimeError):
            lens.make_image(photo, "주가 \U0001F600", "급등", 0.5, "2026-12-03")
        lens.make_image(photo, "삼성, 냉각장치 개발", lens.fit_hanja("4㎿급 CDU 내년 양산"), 0.5, "2026-12-03")


if __name__ == "__main__":
    unittest.main()
