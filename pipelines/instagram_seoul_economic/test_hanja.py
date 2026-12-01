"""카드 제목 한자 → 뜻대로 푼 한글(12/1) + 표에 없는 한자만 대체 글꼴 — 서울경제·LENS 단일 이미지 공통. AWS·AI 호출 없음."""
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
        # 12/1 가독성: 소리가 아니라 뜻대로 — 한 글자 나라 약칭은 나라 이름 전체로, 여러 글자 단어 먼저
        self.assertEqual(f("현대차 中서 고백"), "현대차 중국서 고백")      # 12/1 LENS 깨짐 사례("중서" 아님)
        self.assertEqual(f("김정은, 첫 국빈 訪中"), "김정은, 첫 국빈 방중")   # 12/1 1면 06시 실패 사례
        self.assertEqual(f("6개월 만에 習과 정상회담"), "6개월 만에 시진핑과 정상회담")
        self.assertEqual(f("韓美 정상회담·美中 갈등"), "한미 정상회담·미중 갈등")
        self.assertEqual(f("北 미사일에 日 긴급회의"), "북한 미사일에 일본 긴급회의")
        self.assertEqual(f("中企 대출"), "중기 대출")
        self.assertEqual(f("臺灣 반도체"), "대만 반도체")
        self.assertEqual(f("崔회장·鄭부회장·趙대표"), "최회장·정부회장·조대표")
        self.assertEqual(f("與野 합의, 靑 반대"), "여야 합의, 청 반대")
        self.assertEqual(f("美 금리 동결에 株 반등"), "미국 금리 동결에 주 반등")
        self.assertEqual(f("李대통령"), "이대통령")
        self.assertEqual(f("金총리"), "김총리")                            # 金은 성씨(김)

    def test_table_size(self):
        self.assertGreaterEqual(len(self.se.HANJA), 200)

    def test_unknown_still_caught(self):
        with self.assertRaises(RuntimeError):
            self.se.no_hanja("鬱陵島 방문")                               # no_hanja(표 전용)는 표에 없는 한자면 실패


    def test_build_post_asks_rewrite_for_leftover_hanja(self):
        # 표로도 못 바꾼 한자가 첫 답 제목에 있으면 한 번 다시 쓰게 한다(12/1)
        import io
        from unittest import mock
        from PIL import Image
        se = self.se
        buf = io.BytesIO(); Image.new("RGB", (800, 600)).save(buf, "JPEG")
        art = {"photo_url": "u", "title": "t", "sub_title": "", "content": "", "photo_caption": "", "key": "1",
               "authors": [], "pub_date": "2026-12-01"}
        first = {"title1": "鬱陵島 방문", "title2": "둘째", "caption": "c", "focus_x": 0.5, "hashtags": []}
        second = {"title1": "울릉도 방문", "title2": "둘째", "caption": "c", "focus_x": 0.5, "hashtags": []}
        with mock.patch.object(se, "http_bytes", return_value=buf.getvalue()),              mock.patch.object(se, "write_copy", side_effect=[first, second]) as wc,              mock.patch.object(se, "title_problems", return_value=[]),              mock.patch.object(se, "make_image", return_value=Image.new("RGB", (1080, 1350))):
            _, _, g = se.build_post(art, "2026-12-01", "front")
        self.assertEqual(wc.call_count, 2)
        self.assertIn("한자", wc.call_args.kwargs["note"])
        self.assertEqual(g["title1"], "울릉도 방문")

class DrawHanjaTest(unittest.TestCase):
    """12/1: 한자는 표로 한글로 풀고, 표에 없는 한자만 대체 글꼴로 그린다(서울경제·LENS 공통)."""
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

    def test_fit_reads_korean(self):
        for m in self.mods:
            self.assertEqual(m.fit_hanja("현대차 中서 고백"), "현대차 중국서 고백")
            self.assertEqual(m.fit_hanja("김정은, 첫 국빈 訪中"), "김정은, 첫 국빈 방중")
            self.assertEqual(m.fit_hanja("6개월 만에 習과 정상회담"), "6개월 만에 시진핑과 정상회담")
            self.assertEqual(len(m.HANJA_DRAWABLE), 4888)
            # 표에 없지만 대체 글꼴에 있는 한자는 그대로 남겨 대체 글꼴로 그린다(안전장치)
            self.assertEqual(m.fit_hanja("鬱陵島 방문"), "鬱陵島 방문")
            self.assertEqual(m.hanja_after_table("鬱陵島 中"), ["鬱", "陵", "島"])
            with self.assertRaises(RuntimeError):
                m.fit_hanja("龘 방문")                                     # 대체 글꼴에도 없는 글자는 실패
            self.assertEqual(m.hanja_undrawable("中美 龘"), ["龘"])

    def test_draw_mixed_title(self):
        from PIL import Image, ImageDraw, ImageFont
        if not (self.PRETENDARD.exists() and self.NOTO.exists()):
            self.skipTest("글꼴 파일 없음")
        for m in self.mods:
            im = m.make_image(Image.new("RGB", (1200, 1500), (90, 90, 90)), "울릉도 鬱陵島 방문", "원가 30% 차이 인정", 0.5,
                              "2026-11-28")
            self.assertEqual(im.size, (1080, 1350))
            d = ImageDraw.Draw(im)
            f, fh = ImageFont.truetype(str(self.PRETENDARD), 90), ImageFont.truetype(str(self.NOTO), 90)
            self.assertEqual([s for s, h in m._title_runs("현대차 中서")], ["현대차 ", "中", "서"])
            self.assertGreater(m.title_width(d, "中", f, fh), 60)               # 대체 글꼴로 실제 폭이 잡힘


if __name__ == "__main__":
    unittest.main()
