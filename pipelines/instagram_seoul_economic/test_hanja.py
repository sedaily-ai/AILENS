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


if __name__ == "__main__":
    unittest.main()
