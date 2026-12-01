"""카드 제목 한자 → 한글 바꾸기 표(12/1 확장) — 서울경제·LENS 단일 이미지 공통. AWS·AI 호출 없음."""
import importlib.util
import os
import unittest
from pathlib import Path

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
HERE = Path(__file__).resolve().parent


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


class HanjaTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.se = _load("se_hanja", HERE / "lambda_function.py")

    def test_examples(self):
        f = self.se.no_hanja
        self.assertEqual(f("현대차 中서 고백"), "현대차 중서 고백")        # 12/1 LENS 깨짐 사례
        self.assertEqual(f("김정은, 첫 국빈 訪中"), "김정은, 첫 국빈 방중")   # 12/1 1면 06시 실패 사례
        self.assertEqual(f("臺灣 반도체"), "대만 반도체")                  # 여러 글자 단어 먼저
        self.assertEqual(f("崔회장·鄭부회장·趙대표"), "최회장·정부회장·조대표")
        self.assertEqual(f("與野 합의, 靑 반대"), "여야 합의, 청 반대")
        self.assertEqual(f("美 금리 동결에 株 반등"), "미 금리 동결에 주 반등")
        self.assertEqual(f("金총리"), "김총리")                            # 金은 성씨(김)

    def test_table_size(self):
        self.assertGreaterEqual(len(self.se.HANJA), 200)

    def test_unknown_still_caught(self):
        with self.assertRaises(RuntimeError):
            self.se.no_hanja("鬱陵島 방문")                               # 표에 없는 한자는 기존대로 실패


class DrawHanjaTest(unittest.TestCase):
    """12/1: 한자는 바꾸지 않고 대체 글꼴로 그대로 그린다(서울경제·LENS 공통)."""
    ROOT = HERE.parents[1]
    PRETENDARD = ROOT / "apps" / "mobile" / "assets" / "fonts" / "Pretendard-ExtraBold.otf"
    NOTO = ROOT / "pipelines" / "_fonts" / "NotoSansCJKkr-Black-hanja.otf"

    @classmethod
    def setUpClass(cls):
        cls.mods = [_load("se_draw", HERE / "lambda_function.py"),
                    _load("single_draw", HERE.parent / "instagram_single" / "lambda_function.py")]
        for m in cls.mods:
            m.FONT, m.HANJA_FONT = cls.PRETENDARD, cls.NOTO
            m.FONT_SEMI = cls.PRETENDARD.with_name("Pretendard-SemiBold.otf")
            m.LOGO = HERE / "sedaily-logo-white.png"                     # LENS 로고는 빌드 때만 있어 같은 자리에 아무 로고

    def test_fit_keeps_hanja(self):
        for m in self.mods:
            self.assertEqual(m.fit_hanja("현대차 中서 고백"), "현대차 中서 고백")
            self.assertEqual(m.fit_hanja("김정은, 첫 국빈 訪中"), "김정은, 첫 국빈 訪中")
            self.assertEqual(len(m.HANJA_DRAWABLE), 4888)
            with self.assertRaises(RuntimeError):
                m.fit_hanja("龘 방문")                                     # 대체 글꼴에도 없는 글자는 실패
            self.assertEqual(m.hanja_undrawable("中美 龘"), ["龘"])

    def test_draw_mixed_title(self):
        from PIL import Image, ImageDraw, ImageFont
        if not (self.PRETENDARD.exists() and self.NOTO.exists()):
            self.skipTest("글꼴 파일 없음")
        for m in self.mods:
            im = m.make_image(Image.new("RGB", (1200, 1500), (90, 90, 90)), "현대차 中서 고백", "원가 30% 차이 인정", 0.5,
                              "2026-11-28")
            self.assertEqual(im.size, (1080, 1350))
            d = ImageDraw.Draw(im)
            f, fh = ImageFont.truetype(str(self.PRETENDARD), 90), ImageFont.truetype(str(self.NOTO), 90)
            self.assertEqual([s for s, h in m._title_runs("현대차 中서")], ["현대차 ", "中", "서"])
            self.assertGreater(m.title_width(d, "中", f, fh), 60)               # 대체 글꼴로 실제 폭이 잡힘


if __name__ == "__main__":
    unittest.main()
