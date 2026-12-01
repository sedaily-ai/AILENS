"""사이트 숫자 검사 경고화·기사 날짜 허용(12/1) 단위 테스트 — AWS·AI 호출 없음.

    python -m pytest pipelines/instagram_seoul_economic/test_sitewarn.py
"""
import importlib.util
import io
import os
import unittest
from pathlib import Path
from unittest import mock

from PIL import Image

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se_warn", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)

ART = {"id": "X", "key": "20121121", "title": "이 대통령 \"금리조정 불가피…고금리 파장 최소화\"", "sub_title": "",
       "content": "이재명 대통령은 1일 청와대에서 열린 회의에서 금리 조정이 불가피하다고 말했다. 가계부채는 1900조원을 넘었다.",
       "photo_caption": "이재명 대통령. 연합뉴스", "pub_date": "2026-12-01", "at": "2026-12-01 10:20:00", "authors": [],
       "photo_url": "https://w/news-p.v1.a_P1.jpg", "photo_w": 1200,
       "photos": [{"url": "https://w/news-p.v1.a_P1.jpg", "w": 1200, "caption": "이재명 대통령. 연합뉴스"}]}


def _jpeg():
    b = io.BytesIO()
    Image.new("RGB", (1200, 900), (90, 90, 90)).save(b, "JPEG")
    return b.getvalue()


class DateWords(unittest.TestCase):
    def test_article_date_month_day_pass(self):
        for cap in ("12월 1일 회의에서 밝혔습니다.", "12월 들어 처음 열린 회의", "전날인 11월 30일에도", "12.1 회의"):
            self.assertEqual(se.copy_problems({"caption": cap}, ART, "front"), [], cap)

    def test_other_dates_still_caught(self):
        p = se.copy_problems({"caption": "11월 25일 발표한 대책"}, ART, "front")
        self.assertTrue(any("25일" in x for x in p), p)
        p = se.copy_problems({"caption": "가계부채 2000조원"}, ART, "front")
        self.assertTrue(any("2000조" in x for x in p), p)


class SiteWarn(unittest.TestCase):
    def _run(self, g):
        with mock.patch.object(se, "usable_photos", return_value=ART["photos"]), \
             mock.patch.object(se, "_try_bytes", return_value=_jpeg()), \
             mock.patch.object(se, "write_candidates", return_value=g), \
             mock.patch.object(se, "make_image", return_value=Image.new("RGB", (1080, 1350))):
            return se.prepare_cards(ART, "front", "2026-12-01")

    def test_caption_problem_is_warning_not_failure(self):
        g = {"candidates": [{"title1": "이 대통령", "title2": "금리조정 불가피", "focus_x": 0.5},
                            {"title1": "고금리 파장", "title2": "최소화 대책 강구", "focus_x": 0.5},
                            {"title1": "가계부채 1900조", "title2": "금리 조정 불가피", "focus_x": 0.5}],
             "caption": "가계부채가 2000조원을 넘었습니다.", "hashtags": ["금리"]}
        r = self._run(g)
        self.assertEqual(len(r["candidates"]), 3)
        self.assertTrue(any("2000조" in w for w in r["warnings"]), r["warnings"])

    def test_flagged_titles_fill_with_warning(self):
        g = {"candidates": [{"title1": "이 대통령", "title2": "금리조정 불가피", "focus_x": 0.5},
                            {"title1": "가계부채 3000조", "title2": "금리 조정 불가피", "focus_x": 0.5}],
             "caption": "이재명 대통령이 1일 금리 조정이 불가피하다고 말했습니다.", "hashtags": []}
        r = self._run(g)
        self.assertEqual(r["warnings"], [])
        self.assertEqual(len(r["candidates"]), 2)
        self.assertEqual(r["candidates"][0].get("warnings", []), [])               # 통과한 후보가 먼저
        self.assertTrue(any("3000조" in w for w in r["candidates"][1]["warnings"]))

    def test_auto_post_still_fails(self):
        g = {"title1": "가계부채 3000조", "title2": "금리 불가피", "caption": "가계부채 3000조원", "hashtags": []}
        with mock.patch.object(se, "http_bytes", return_value=_jpeg()), \
             mock.patch.object(se, "write_copy", return_value=g), \
             mock.patch.object(se, "title_problems", return_value=[]):
            with self.assertRaises(se.CopyCheckError):
                se.build_post(dict(ART), "2026-12-01", "front")


if __name__ == "__main__":
    unittest.main()
