"""코주부 하루 10건(주식 4·부동산 3·코인 3) 시간표·주제 입력 단위 테스트 — AWS·AI 호출 없음.

    python -m pytest pipelines/instagram_seoul_economic/test_cojuboo.py
"""
import importlib.util
import os
import unittest
from pathlib import Path
from unittest import mock

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se_cjb", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)


def _a(i, group, page):
    return {"id": f"N{i}", "title": f"{group} 기사 {i}", "group": group, "page": page, "at": "2026-11-30 18:00:00"}


CANDS = [_a(1, "주식", 18), _a(2, "주식", 19), _a(3, "부동산", 20), _a(4, "코인", 22), _a(5, "부동산", 21)]


class Cojuboo(unittest.TestCase):
    def test_quota(self):
        self.assertEqual(se.COJUBOO_QUOTA, {"주식": 4, "부동산": 3, "코인": 3})
        self.assertEqual(se.MAX_COJUBOO_PER_DAY, 10)
        self.assertEqual(len(se.COJUBOO_ORDER), 10)

    def test_topic_first(self):
        self.assertEqual(se.pick_cojuboo(CANDS, [], "부동산")["id"], "N3")   # 지면 앞쪽 부동산
        self.assertEqual(se.pick_cojuboo(CANDS, [], "코인")["id"], "N4")
        self.assertEqual(se.pick_cojuboo(CANDS, [], "주식")["id"], "N1")

    def test_topic_missing_fills_other(self):
        no_coin = [c for c in CANDS if c["group"] != "코인"]
        self.assertIn(se.pick_cojuboo(no_coin, ["주식"] * 4, "코인")["group"], ("부동산",))   # 주식 몫 4 다 씀 → 부동산
        self.assertIsNotNone(se.pick_cojuboo([_a(9, "주식", 18)], ["주식"] * 4, "코인"))    # 몫 없어도 아무 주제

    def test_no_topic_uses_order(self):
        self.assertEqual(se.pick_cojuboo(CANDS, [])["group"], "주식")
        self.assertEqual(se.pick_cojuboo(CANDS, ["주식"] * 4)["group"], "부동산")
        self.assertEqual(se.pick_cojuboo(CANDS, ["주식"] * 4 + ["부동산"])["group"], "코인")

    def test_auto_post_passes_topic(self):
        with mock.patch.object(se, "load_state", return_value={}), \
             mock.patch.object(se, "cojuboo_candidates", return_value=CANDS), \
             mock.patch.object(se, "build_post", side_effect=RuntimeError("stop")) as bp:
            with self.assertRaises(RuntimeError):
                se.auto_post({"kind": "cojuboo", "topic": "코인", "date": "2026-12-01", "dry_run": True})
        self.assertEqual(bp.call_args[0][0]["id"], "N4")


if __name__ == "__main__":
    unittest.main()
