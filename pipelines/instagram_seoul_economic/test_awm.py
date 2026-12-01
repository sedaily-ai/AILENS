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


def _item(key, title, cats, page, date="20261201", caption="사진 설명. 연합뉴스", w=800, at="18:00:00", top=False):
    cat_xml = "".join(f'<category name="{c}" />' for c in cats)
    para = "TOP" if top else "9"
    paper = (f"<paper><publishInfo><date>{date}</date></publishInfo>"
             f"<editingInfo><paperNumber>{page}</paperNumber><paragraph>{para}</paragraph></editingInfo></paper>"
             ) if page is not None else ""
    return ET.fromstring(
        f'<item type="text"><nsid>N{key}</nsid><key>{key}</key><title>{title}</title><subTitle></subTitle>'
        f"<date>2026-11-30</date><time>{at}</time><content>본문 {title}</content>{cat_xml}"
        f'<image href="https://img/{key}.jpg" width="{w}" height="500" caption_content="{caption}" />'
        f"{paper}</item>")


def _root(items):
    r = ET.Element("items")
    for i in items:
        r.append(i)
    return r


# 12/1자 신문 모양: 8면 경제 → 11면 Biz → 12면 Tech → 14면 Bio(+증권) → 16면 Life → 17면 증권(섹션 끝)
ITEMS = [
    _item("1", "물가 2%대 유지", ["경제,경제동향,경제동향"], 8, top=True),             # 섹션 앞 경제 면 → 제외
    _item("2", "車 운반선 명명", ["산업,기업,비즈니스"], 8),                          # 8면은 산업 과반 아님 → 제외
    _item("3", "LG전자 멕시코 캠퍼스", ["산업,기업,비즈니스"], 11, at="17:00:00"),
    _item("4", "현대차 광저우 기지", ["산업,기업,비즈니스", "증권,국내증시,거래소"], 11, top=True, at="23:00:00"),
    _item("5", "고급휘발유 소비 감소", ["경제,경제일반,경제일반"], 11, at="18:00:00"),  # 섹션 안 경제 → Biz
    _item("6", "과기원도 탈수능", ["IT·과학,IT일반,IT일반"], 12, top=True),
    _item("7", "KT 소마AI 출시", ["산업,중기·벤처,중소기업"], 12),
    _item("8", "K미용의료 수출", ["문화·라이프,건강·의료,제약·바이오"], 14, top=True),
    _item("9", "바이오주 급등", ["증권,국내증시,코스닥"], 14),                         # 섹션 면이지만 증권 → 제외
    _item("10", "설화수 일본 매장", ["산업,생활,뷰티"], 16, top=True),
    _item("11", "롯데 잡카페", ["산업,생활,유통"], 16),
    _item("12", "코스피 강세", ["증권,국내증시,거래소"], 17, top=True),
    _item("13", "외인 순매수", ["증권,국내증시,거래소"], 17),
    _item("14", "뒤쪽 산업 기사", ["산업,기업,비즈니스"], 19),                         # 섹션이 17면에서 끝남 → 제외
    _item("15", "종합면 산업 기사", ["산업,기업,비즈니스"], 3),                         # 1~5면 → 제외
    _item("16", "웹 기사", ["산업,기업,비즈니스"], None),                              # 지면 정보 없음 → 제외
    _item("17", "사진 설명 없는 기사", ["산업,기업,비즈니스"], 11, caption=""),         # 설명 없음 → 제외
    _item("18", "작은 사진 기사", ["산업,생활,식품"], 16, w=300),                     # 사진 작음 → 제외
    _item("19", "다른 날 지면", ["산업,기업,비즈니스"], 11, date="20261128"),          # 지면 날짜 다름 → 제외
]


class AwmTest(unittest.TestCase):
    def setUp(self):
        roots = {"20261130": _root(ITEMS[:9]), "20261201": _root(ITEMS[9:])}
        self.p = mock.patch.object(se, "_xml_root", side_effect=lambda d: roots.get(d))
        self.p.start()

    def tearDown(self):
        self.p.stop()

    def test_section_label(self):
        f = se.awm_section
        self.assertEqual(f(["산업,기업,비즈니스"]), "Biz&Company")
        self.assertEqual(f(["IT·과학,IT일반,IT일반"]), "Tech&biz")
        self.assertEqual(f(["산업,중기·벤처,벤처·스타트업"]), "Tech&biz")
        self.assertEqual(f(["IT·과학,과학,생명과학"]), "Bio&biz")
        self.assertEqual(f(["문화·라이프,건강·의료,제약·바이오"]), "Bio&biz")
        self.assertEqual(f(["산업,생활,식품"]), "Life&biz")
        self.assertIsNone(f(["증권,국내증시,거래소"]))
        self.assertIsNone(f([]))

    def test_candidates(self):
        c = se.awm_candidates("2026-12-01")
        # 면 순서, 같은 면에선 면머리(TOP) 먼저
        self.assertEqual([a["key"] for a in c], ["4", "3", "5", "6", "7", "8", "10", "11"])
        self.assertEqual({a["key"]: a["group"] for a in c},
                         {"4": "Biz&Company", "3": "Biz&Company", "5": "Biz&Company", "6": "Tech&biz",
                          "7": "Tech&biz", "8": "Bio&biz", "10": "Life&biz", "11": "Life&biz"})

    def test_pick_rotates_sections_top_first(self):
        c = se.awm_candidates("2026-12-01")
        picked, groups, titles = [], [], []
        for _ in range(8):
            a = se.pick_awm([x for x in c if x["id"] not in {p["id"] for p in picked}], groups, titles)
            picked.append(a)
            groups.append(a["group"])
            titles.append(a["title"])
        # Biz→Tech→Bio→Life 면머리 4건, 그다음 바퀴: Biz, Tech, (Bio 없음 → Life), Biz
        self.assertEqual([a["key"] for a in picked], ["4", "6", "8", "10", "3", "7", "11", "5"])

    def test_pick_falls_back_and_empty(self):
        life = [a for a in se.awm_candidates("2026-12-01") if a["group"] == "Life&biz"]
        self.assertEqual(se.pick_awm(life, [], [])["key"], "10")            # Biz 칸이지만 Life만 남음
        self.assertIsNone(se.pick_awm([], [], []))

    def test_section_pages_spill_over(self):
        # 11/27자처럼 Biz가 두 면(11·12), Life가 세 면(16~18)에 걸쳐도 이어서 잡고, 증권 면(19)에서 끝
        mk = lambda pg, c: {"page": pg, "categories": [c]}  # noqa: E731
        arts = [mk(8, "경제,경제일반"), mk(8, "경제,경제동향"), mk(11, "산업,기업"), mk(11, "산업,기업"),
                mk(12, "산업,기업"), mk(14, "IT·과학,게임"), mk(15, "문화·라이프,건강·의료,제약·바이오"),
                mk(15, "증권,국내증시"), mk(16, "산업,생활,유통"), mk(18, "산업,생활,뷰티"),
                mk(19, "증권,증권일반"), mk(19, "증권,국내증시"), mk(21, "산업,기업")]
        self.assertEqual(se.awm_section_pages(arts),
                         {11: "Biz&Company", 12: "Biz&Company", 14: "Tech&biz", 15: "Bio&biz",
                          16: "Life&biz", 18: "Life&biz"})

    def test_article_follows_page_section(self):
        # 16면(Life)에 실린 '산업,기업' 분류 기사는 Life&biz로(12/1 빈폴 기사)
        roots = {"20261201": _root([_item("50", "빈폴 북촌 팝업", ["산업,기업,비즈니스"], 16),
                                    _item("51", "롯데 잡카페", ["산업,생활,유통"], 16, top=True),
                                    _item("52", "올리브영 해외", ["산업,생활,뷰티"], 16),
                                    _item("53", "삼성 투자", ["산업,기업,비즈니스"], 11, top=True),
                                    _item("54", "LG 투자", ["산업,기업,비즈니스"], 11)])}
        with mock.patch.object(se, "_xml_root", side_effect=lambda d: roots.get(d)):
            g = {a["key"]: a["group"] for a in se.awm_candidates("2026-12-01")}
        self.assertEqual(g["50"], "Life&biz")
        self.assertEqual(g["53"], "Biz&Company")

    def test_top_graphic_allowed(self):
        # 12/1: 면머리는 이미지가 그래픽(사진 설명 없음·'그래픽' 표기)이어도, 작아도 후보. 일반 기사는 그대로 제외
        roots = {"20261201": _root([
            _item("60", "K미용의료 수출", ["문화·라이프,건강·의료,제약·바이오"], 14, top=True, caption=""),
            _item("61", "비만약 추격", ["문화·라이프,건강·의료,제약·바이오"], 14, caption=""),
            _item("62", "삼성 투자", ["산업,기업,비즈니스"], 11, top=True, caption="그래픽=김그래픽"),
            _item("63", "LG 투자", ["산업,기업,비즈니스"], 11),
            _item("64", "작은 면머리", ["산업,생활,유통"], 16, top=True, w=300),
            _item("66", "작은 일반 기사", ["산업,생활,유통"], 16, w=300),
            _item("65", "롯데 잡카페", ["산업,생활,유통"], 16)])}
        with mock.patch.object(se, "_xml_root", side_effect=lambda d: roots.get(d)):
            keys = [a["key"] for a in se.awm_candidates("2026-12-01")]
        self.assertEqual(keys, ["62", "63", "60", "64", "65"])

    def test_front_top_small_photo(self):
        # 12/1자 1면 LG엔솔 면머리(500px)가 빠져 06시가 비었다 → 면머리는 작아도 넣는다
        roots = {"20261201": _root([_item("70", "LG엔솔 ESS", ["산업,기업,비즈니스"], 1, top=True, w=500),
                                    _item("71", "작은 1면 기사", ["정치,정치일반"], 1, w=400),
                                    _item("72", "1면 기사", ["정치,정치일반"], 1)])}
        with mock.patch.object(se, "_xml_root", side_effect=lambda d: roots.get(d)):
            self.assertEqual([a["key"] for a in se.front_page("2026-12-01")], ["70", "72"])

    def test_photo_rules_500_and_news_p(self):
        # 12/1: 500px 통과(400px 제외), 설명 없는 이미지는 주소가 news-p(사진)면 통과·news-g(그래픽)면 제외
        mk = lambda w, url, cap="": {"title": "t", "photo_url": url, "photo_w": w, "photo_caption": cap}  # noqa: E731
        self.assertTrue(se._photo_ok(mk(500, "https://w/news-p.v1.a_P1.jpg", "설명")))
        self.assertFalse(se._photo_ok(mk(400, "https://w/news-p.v1.a_P1.jpg", "설명")))
        self.assertFalse(se._maybe_graphic(mk(800, "https://w/news-p.v1.a_P1.jpg")))
        self.assertTrue(se._maybe_graphic(mk(800, "https://w/news-g.v1.a_P1.jpg")))
        self.assertFalse(se._maybe_graphic(mk(800, "https://w/news-g.v1.a_P1.jpg", "설명 있음")))

    def test_daily_limit_10(self):
        self.assertEqual(se.MAX_AWM_PER_DAY, 10)

    def test_lead_word(self):
        self.assertEqual(se._lead_word("[단독] 삼성전자, 반도체 투자"), "삼성전자")
        self.assertEqual(se._lead_word("‘택시난’ 서울"), "택시난")

    def test_start_guard(self):
        with mock.patch.object(se, "load_state") as ls:
            r = se.auto_post({"kind": "awm", "date": "2026-11-30"})
        self.assertEqual(r["skipped"], "before start")
        ls.assert_not_called()

    def test_skip_cojuboo_posted(self):
        state = {"2026-12-01_cojuboo": [{"id": "N4", "title": "현대차 광저우 기지"}]}
        with mock.patch.object(se, "load_state", return_value=state),              mock.patch.object(se, "awm_candidates", return_value=se.awm_candidates("2026-12-01")),              mock.patch.object(se, "build_post", side_effect=RuntimeError("stop")) as bp:
            with self.assertRaises(RuntimeError):
                se.auto_post({"kind": "awm", "date": "2026-12-01", "dry_run": True})
        self.assertEqual(bp.call_args[0][0]["key"], "3")     # 코주부에 올린 N4(Biz 면머리)는 건너뛰고 다음 Biz

    def test_account_of_awm_key(self):
        self.assertEqual(se.account_of_key("2026-12-01_awm"), "awsomemoney_official")
        self.assertEqual(se.STATE_KINDS["_awm"], ("awsomemoney_official", "자동"))


if __name__ == "__main__":
    unittest.main()
