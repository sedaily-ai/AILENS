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

    def test_top_first(self):
        cands = [_a(1, "주식", 18), _a(2, "주식", 19), _a(3, "부동산", 20)]
        cands[1]["top"] = True                                            # 19면 면머리가 18면 일반 기사보다 먼저
        self.assertEqual(se.pick_cojuboo(cands, [], "주식")["id"], "N2")
        self.assertEqual(se.pick_cojuboo(cands, [], "부동산")["id"], "N3")

    def test_skips_awm_posted_same_day(self):
        state = {"2026-12-01_awm_manual": [{"id": "N4", "title": "코인 기사 4"}]}
        with mock.patch.object(se, "load_state", return_value=state), \
             mock.patch.object(se, "cojuboo_candidates", return_value=CANDS), \
             mock.patch.object(se, "build_post", side_effect=RuntimeError("stop")) as bp:
            with self.assertRaises(RuntimeError):
                se.auto_post({"kind": "cojuboo", "topic": "코인", "date": "2026-12-01", "dry_run": True})
        self.assertNotEqual(bp.call_args[0][0]["id"], "N4")             # 어썸머니에 나간 코인 기사는 건너뜀

    def test_stock_needs_first_category(self):
        hyundai = {"title": "지구 883바퀴 달렸다…현대차그룹의 품질 집념", "page": 11,
                   "categories": ["산업,기업,비즈니스", "산업,기업일반,기업일반", "증권,국내증시,거래소"]}
        self.assertIsNone(se.cojuboo_group(hyundai))                      # 세 번째 분류만 증권 → 주식 아님
        stock = {"title": "개별 종목 VI 발동 2배", "page": 18, "categories": ["증권,국내증시,거래소"]}
        self.assertEqual(se.cojuboo_group(stock), "주식")


    def test_market_signal_pages(self):
        # 12/1자 모양: 산업 섹션 11·12·14(증권 섞임)·16면 → 마켓 시그널 17·19면 → 부동산 21면에서 끝
        mk = lambda pg, c: {"page": pg, "categories": [c]}  # noqa: E731
        arts = [mk(11, "산업,기업"), mk(11, "산업,기업"), mk(12, "IT·과학,IT일반"), mk(12, "IT·과학,IT일반"),
                mk(14, "증권,국내증시"), mk(14, "문화·라이프,건강·의료,제약·바이오"), mk(14, "문화·라이프,건강·의료,제약·바이오"),
                mk(16, "산업,생활,유통"), mk(17, "증권,국내증시"), mk(17, "Signal,Deal,M&A"), mk(17, "산업,기업"),
                mk(19, "증권,국내증시"), mk(21, "부동산,부동산일반"), mk(22, "증권,국내증시")]
        self.assertEqual(se.market_signal_pages(arts), {17, 19})

    def test_stock_is_market_signal_page(self):
        lg = {"title": "LG화학, 새 감사인에 한영 [시그널]", "page": 17, "categories": ["산업,기업,비즈니스"]}
        self.assertEqual(se.cojuboo_group(lg, {17, 19}), "주식")          # 분류가 산업이어도 마켓 시그널 면이면 주식
        stock = {"title": "개별 종목 VI", "page": 9, "categories": ["증권,국내증시,거래소"]}
        self.assertIsNone(se.cojuboo_group(stock, {17, 19}))               # 마켓 시그널 면 밖 증권 기사는 아님
        coin = {"title": "비트코인 급락", "page": 17, "categories": ["증권,국내증시"]}
        self.assertEqual(se.cojuboo_group(coin, {17, 19}), "코인")          # 코인 기사는 코인


if __name__ == "__main__":
    unittest.main()
