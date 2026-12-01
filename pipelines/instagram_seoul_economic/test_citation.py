"""캡션 출처 줄(인용 형식)·기간 숫자 대조 단위 테스트 — AWS·AI 호출 없음.

    python -m unittest pipelines/instagram_seoul_economic/test_citation.py
"""
import importlib.util
import os
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se_cite", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)

TITLE = "의사 국가고시 특정 과목 만점자, 갑자기 쏟아졌다…5년 새 20명→137명 '쑥'"


def _xml(writers="", author=""):
    return ET.fromstring(
        f'<item type="text"><nsid>2KK9X</nsid><key>20120178</key><title>{TITLE}</title><subTitle></subTitle>'
        f"<date>2026-11-29</date><time>06:57:09</time><author>{author}</author><writers>{writers}</writers>"
        f'<content>본문</content><url href="https://www.sedaily.com/article/20120178?ref=sedailyEng" /></item>')


class Citation(unittest.TestCase):
    def test_one_writer(self):
        a = se._article(_xml('<writer id="1" name="남윤정" departName="사회부" />'))
        self.assertEqual(se.citation(a), f"📰 남윤정 기자 (2026. 11. 29.). {TITLE}. 서울경제, "
                                         "https://www.sedaily.com/article/20120178")

    def test_many_writers(self):
        a = se._article(_xml('<writer name="남윤정" /><writer name="김철수" /><writer name="남윤정" />'))
        self.assertTrue(se.citation(a).startswith("📰 남윤정·김철수 기자 (2026. 11. 29.)."))

    def test_author_text_fallback(self):
        a = se._article(_xml(author="노우리 기자(we1228@sedaily.com)"))
        self.assertTrue(se.citation(a).startswith("📰 노우리 기자 (2026. 11. 29.)."))

    def test_no_writer(self):
        a = se._article(_xml())
        self.assertEqual(se.citation(a), f"📰 서울경제 (2026. 11. 29.). {TITLE}. https://www.sedaily.com/article/20120178")

    def test_date_no_zero_pad_and_ref_removed(self):
        c = se.citation({"key": "", "url": "https://www.sedaily.com/article/1?ref=x", "title": "[단독] 제목",
                         "pub_date": "2026-01-05", "authors": ["가나다"]})
        self.assertEqual(c, "📰 가나다 기자 (2026. 1. 5.). [단독] 제목. 서울경제, https://www.sedaily.com/article/1")

    def test_title_ending_punctuation(self):
        c = se.citation({"key": "9", "title": "무슨 사연 있길래?", "pub_date": "2026-11-30", "authors": []})
        self.assertEqual(c, "📰 서울경제 (2026. 11. 30.). 무슨 사연 있길래? https://www.sedaily.com/article/9")
        c = se.citation({"key": "9", "title": "대박…", "pub_date": "2026-11-30", "authors": ["가나다"]})
        self.assertIn("대박… 서울경제, ", c)

    def test_caption_order(self):
        cap = se.assemble_caption("본문", "사진=권욱 기자", "cojuboo", ["태그"], "📰 출처")
        self.assertIn("사진=권욱 기자\n📰 출처\n\n#태그", cap)
        self.assertNotIn("투자 권유", cap)                              # 12/1: 코주부 면책 문구 뺌
        self.assertNotIn("원문: 서울경제신문", cap)


class PeriodNumbers(unittest.TestCase):
    SRC = "현대차그룹 캘리포니아 주행 시험장은 2005년 모하비 사막에 조성됐다. 누적 3540만km를 달렸다."

    def test_calculated_period_flagged(self):
        self.assertIn("21년간", se.missing_numbers("21년간 3540만km 주행", self.SRC))

    def test_period_in_article_passes(self):
        self.assertEqual(se.missing_numbers("21년간 3540만km 주행", self.SRC + " 21년간 시험했다."), [])

    def test_year_still_lenient(self):
        self.assertEqual(se.missing_numbers("2005년 조성된 시험장", self.SRC), [])

    def test_date_still_lenient(self):
        self.assertEqual(se.missing_numbers("11월 29일 발표", "11월 29일 발표했다"), [])

    def test_variants(self):
        self.assertIn("3년 만에", se.missing_numbers("3년 만에 흑자", "2023년 이후 처음"))
        self.assertEqual(se.missing_numbers("3년 만에 흑자", "3년 만에 흑자 전환"), [])
        self.assertIn("6개월", se.missing_numbers("6개월 연장", "6일 연장"))
        self.assertEqual(se.missing_numbers("5일째 하락", "코스피가 5일째 떨어졌다"), [])
        self.assertEqual(se.missing_numbers("1년 만기 예금", "1년 만기 예금 금리"), [])


if __name__ == "__main__":
    unittest.main()
