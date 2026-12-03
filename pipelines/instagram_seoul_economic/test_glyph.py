"""카드 제목 — 글꼴에 없는 글자(12/3 어썸머니 "4㎿급" 네모 깨짐). 단위 기호 풀기 + 그리기 전 글꼴 확인. AWS·AI 호출 없음.

    python -m unittest pipelines/instagram_seoul_economic/test_glyph.py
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
_spec = importlib.util.spec_from_file_location("se_glyph", HERE / "lambda_function.py")
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)
se.FONT = ROOT / "apps" / "mobile" / "assets" / "fonts" / "Pretendard-ExtraBold.otf"     # 저장소 글꼴(배포 zip과 같은 파일)
se.HANJA_FONT = ROOT / "pipelines" / "_fonts" / "NotoSansCJKkr-Black-hanja.otf"


class GlyphTest(unittest.TestCase):
    def test_unit_symbols(self):
        self.assertEqual(se.fix_symbols("4㎿급 CDU"), "4MW급 CDU")          # 12/3 사례
        self.assertEqual(se.fix_symbols("10㎾·5㎞·3㎏"), "10kW·5km·3kg")
        self.assertEqual(se.fix_symbols("84㎡ 아파트, 영하 10℃"), "84m² 아파트, 영하 10°C")

    def test_fit_title(self):
        self.assertEqual(se.fit_hanja("4㎿급 CDU 내년 양산"), "4MW급 CDU 내년 양산")
        self.assertEqual(se.fit_hanja("현대차 中서 고백"), "현대차 중국서 고백")      # 한자 처리 그대로

    def test_normal_text_ok(self):
        t = "삼성, 냉각장치 개발 4MW급 \"CDU\" 내년 양산…3.5% ↑ · ~ ! ? ( ) [ ] 84m² °C"
        self.assertEqual(se.missing_glyphs(t), [])

    def test_missing_glyph_found(self):
        self.assertEqual(se.missing_glyphs("4㎿급"), ["㎿"])                 # 풀기 전 기호는 글꼴에 없다
        self.assertEqual(se.missing_glyphs("좋아요 \U0001F600"), ["\U0001F600"])   # 이모지 등 표에 없는 글자도 잡는다
        with self.assertRaises(RuntimeError):
            se.fit_hanja("주가 \U0001F600 급등")

    def test_copy_problems_asks_rewrite(self):
        art = {"title": "주가 급등", "sub_title": "", "content": "", "photo_caption": "", "at": "2026-12-03 09:00:00"}
        p = se.copy_problems({"title1": "주가 \U0001F680", "title2": "급등", "caption": ""}, art, "awm")
        self.assertTrue(any("글꼴에 없는" in x for x in p))
        p = se.copy_problems({"title1": "4㎿급 CDU", "title2": "양산", "caption": ""},
                             {**art, "title": "4㎿급 CDU 양산"}, "awm")
        self.assertFalse(any("글꼴에 없는" in x for x in p))                 # ㎿는 풀면 되므로 다시 쓰기 안 함

    def test_make_image_refuses(self):
        photo = Image.new("RGB", (1200, 1500), "gray")
        with self.assertRaises(RuntimeError):
            se.make_image(photo, "주가 \U0001F600", "급등", 0.5, "2026-12-03")

    def test_edit_title(self):
        self.assertEqual(se.clean_edit_title("4㎿급  CDU"), "4MW급 CDU")
        with self.assertRaises(se.UserError):
            se.clean_edit_title("주가 \U0001F600")


if __name__ == "__main__":
    unittest.main()
