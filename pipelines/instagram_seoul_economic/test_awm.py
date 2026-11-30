"""어썸머니(@awsomemoney_official) 자동 게시 단위 테스트 — AWS·AI 호출 없음.

    python -m unittest pipelines/instagram_seoul_economic/test_awm.py
"""
import importlib.util
import os
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from unittest import mock

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se_awm", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)


def _item(key, title, cats, page, date="20261130", caption="사진 설명. 연합뉴스", w=800, at="18:00:00"):
    cat_xml = "".join(f'<category name="{c}" />' for c in cats)
    paper = (f"<paper><publishInfo><date>{date}</date></publishInfo>"
             f"<editingInfo><paperNumber>{page}</paperNumber></editingInfo></paper>") if page is not None else ""
    return ET.fromstring(
        f'<item type="text"><nsid>N{key}</nsid><key>{key}</key><title>{title}</title><subTitle></subTitle>'
        f"<date>2026-11-29</date><time>{at}</time><content>본문 {title}</content>{cat_xml}"
        f'<image href="https://img/{key}.jpg" width="{w}" height="500" caption_content="{caption}" />'
        f"{paper}</item>")


def _root(items):
    r = ET.Element("items")
    for i in items:
        r.append(i)
    return r


ITEMS = [
    _item("1", "삼성전자 반도체 투자", ["산업,기업,비즈니스"], 11),
    _item("2", "물가 2%대 유지", ["경제,경제동향,경제동향"], 8),
    _item("3", "종합면 산업 기사", ["산업,기업,비즈니스"], 3),                      # 1~5면 → 제외
    _item("4", "코스피 강세", ["증권,시황,시황"], 18),                                # 분류 다름 → 제외
    _item("5", "현대차 수소차 판매", ["산업,자동차,자동차"], 12),
    _item("6", "그래픽 기사", ["경제,경제일반,경제일반"], 9, caption="자료=통계청 그래픽"),  # 그래픽 → 제외
    _item("7", "사진 설명 없는 기사", ["산업,기업,비즈니스"], 13, caption=""),          # 설명 없음 → 제외
    _item("8", "작은 사진 기사", ["경제,경제일반,경제일반"], 9, w=300),                # 사진 작음 → 제외
    _item("9", "다른 날 지면", ["산업,기업,비즈니스"], 11, date="20261128"),          # 지면 날짜 다름 → 제외
    _item("10", "삼성전자 파운드리 수주", ["산업,기업,비즈니스"], 14),
    _item("11", "웹 기사", ["산업,기업,비즈니스"], None),                             # 지면 정보 없음 → 제외
    _item("12", "가계부채 증가", ["경제,금융정책,금융정책", "산업,기업,비즈니스"], 9),  # 9면 = 경제 면 → 제외(11/30)
    _item("13", "고급휘발유 소비 감소", ["경제,경제일반,경제일반"], 11),             # 11면 = 산업 과반 면 → 경제지만 후보
    _item("14", "LG전자 멕시코 캠퍼스", ["산업,기업,비즈니스"], 11),
]


class AwmTest(unittest.TestCase):
    def setUp(self):
        roots = {"20261129": _root(ITEMS[:6]), "20261130": _root(ITEMS[6:])}
        self.p = mock.patch.object(se, "_xml_root", side_effect=lambda d: roots.get(d))
        self.p.start()

    def tearDown(self):
        self.p.stop()

    def test_candidates_filter(self):
        c = se.awm_candidates("2026-11-30")
        # 8면(경제 1건)·9면(경제 과반)의 경제 기사는 빠지고, 11면(산업 2·경제 1)의 경제 기사(13)는 들어간다
        self.assertEqual([a["key"] for a in c], ["1", "13", "14", "5", "10"])   # 면 순서
        self.assertEqual({a["key"]: a["group"] for a in c},
                         {"1": "산업", "13": "경제", "14": "산업", "5": "산업", "10": "산업"})

    def test_pick_order_industry_first(self):
        c = se.awm_candidates("2026-11-30")
        picked, groups, titles = [], [], []
        for _ in range(5):
            a = se.pick_awm([x for x in c if x["id"] not in {p["id"] for p in picked}], groups, titles)
            picked.append(a)
            groups.append(a["group"])
            titles.append(a["title"])
        # 경제 후보가 1건뿐이라 5번째 칸은 산업으로 채운다
        self.assertEqual(groups, ["산업", "산업", "경제", "산업", "산업"])
        self.assertEqual([a["key"] for a in picked], ["1", "14", "13", "5", "10"])

    def test_pick_falls_back_to_other_group(self):
        c = [a for a in se.awm_candidates("2026-11-30") if a["group"] == "경제"]
        self.assertEqual(se.pick_awm(c, [], [])["group"], "경제")
        self.assertIsNone(se.pick_awm([], [], []))

    def test_lead_word(self):
        self.assertEqual(se._lead_word("[단독] 삼성전자, 반도체 투자"), "삼성전자")
        self.assertEqual(se._lead_word("‘택시난’ 서울"), "택시난")

    def test_start_guard(self):
        with mock.patch.object(se, "load_state") as ls:
            r = se.auto_post({"kind": "awm", "date": "2026-11-30"})
        self.assertEqual(r["skipped"], "before start")
        ls.assert_not_called()

    def test_skip_cojuboo_posted(self):
        state = {"2026-12-01_cojuboo": [{"id": "N1", "title": "삼성전자 반도체 투자"}]}
        with mock.patch.object(se, "load_state", return_value=state),              mock.patch.object(se, "awm_candidates", return_value=se.awm_candidates("2026-11-30")),              mock.patch.object(se, "build_post", side_effect=RuntimeError("stop")) as bp:
            with self.assertRaises(RuntimeError):
                se.auto_post({"kind": "awm", "date": "2026-12-01", "dry_run": True})
        self.assertEqual(bp.call_args[0][0]["key"], "14")    # 코주부에 올린 N1(삼성전자)은 건너뜀

    def test_account_of_awm_key(self):
        self.assertEqual(se.account_of_key("2026-12-01_awm"), "awsomemoney_official")
        self.assertEqual(se.STATE_KINDS["_awm"], ("awsomemoney_official", "자동"))


if __name__ == "__main__":
    unittest.main()
