"""홈페이지 '많이 본 뉴스' 순위 게시(12/1, 서울경제 연예 칸 대체) 단위 테스트 — 네트워크·AWS·AI 호출 없음.

    python -m pytest pipelines/instagram_seoul_economic/test_popular.py
"""
import importlib.util
import os
import unittest
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path
from unittest import mock

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se_pop", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)


def _page(rows):
    lis = "".join(f'<li><span class="counter">{i}</span><figure><a href="//www.sedaily.com/article/{k}">'
                  f'<img src="x"></a></figure><div class="box"><h2 class="headline"><a href="//www.sedaily.com/article/{k}">'
                  f'{t}</a></h2><p class="cate"> {c} </p></div></li>' for i, (k, t, c) in enumerate(rows, 1))
    return f'<html><h2 class="title">많이 본 뉴스</h2><ul>{lis}</ul></html>'.encode()


HOME = _page([("1", "목욕탕 칼럼", "오피니언"), ("2", "유튜버 여행", "국제"), ("3", "샤워 영상", "기업")])
SOC = _page([("11", "흉기 사건", "사건사고"), ("12", "안 썩는 빵", "사회일반")])
POL = _page([("21", "국민배당", "국회"), ("2", "유튜버 여행", "국제")])
PAGES = {se.POPULAR_HOME: HOME, se.POPULAR_SUB[0]: SOC, se.POPULAR_SUB[1]: POL}


def _item(key, title, cats=("국제,국제일반",), caption="사진 설명. 연합뉴스", w=800):
    cat = "".join(f'<category name="{c}" />' for c in cats)
    return ET.fromstring(f'<item><nsid>N{key}</nsid><key>{key}</key><title>{title}</title><subTitle></subTitle>'
                         f'<date>2026-12-01</date><time>09:00:00</time><content>본문</content>{cat}'
                         f'<image href="https://w/news-p.v1.{key}_P1.jpg" width="{w}" height="500" caption_content="{caption}" /></item>')


def _root(items):
    r = ET.Element("items")
    for i in items:
        r.append(i)
    return r


NOW = datetime(2026, 12, 1, 10, 0, tzinfo=se.KST)


class PopularTest(unittest.TestCase):
    def setUp(self):
        self.p = mock.patch.object(se, "http_bytes", side_effect=lambda u: PAGES[u])
        self.p.start()

    def tearDown(self):
        self.p.stop()

    def test_ranking_parse(self):
        r = se.popular_ranking(se.POPULAR_HOME)
        self.assertEqual([(x["rank"], x["key"], x["cate"]) for x in r], [(1, "1", "오피니언"), (2, "2", "국제"), (3, "3", "기업")])

    def test_queue_excludes_opinion_and_interleaves(self):
        q = se.popular_queue()
        # 오피니언(1) 제외, 홈 다음 사회1·정치1·사회2, 홈과 겹친 정치2(=홈 2위)는 한 번만
        self.assertEqual([(x["src"], x["key"]) for x in q], [("홈", "2"), ("홈", "3"), ("사회", "11"), ("정치", "21"), ("사회", "12")])

    def test_home_read_fail_uses_sub(self):
        def fake(u):
            if u == se.POPULAR_HOME:
                raise OSError("down")
            return PAGES[u]
        with mock.patch.object(se, "http_bytes", side_effect=fake):
            self.assertEqual([x["key"] for x in se.popular_queue()], ["11", "21", "12", "2"])

    def test_articles_by_keys_reads_back_until_found(self):
        roots = {"20261201": _root([_item("2", "유튜버 여행")]), "20261129": _root([_item("11", "흉기 사건")])}
        calls = []
        def fake_root(d):
            calls.append(d)
            return roots.get(d)
        with mock.patch.object(se, "_xml_root", side_effect=fake_root):
            got = se.articles_by_keys({"2", "11"}, NOW)
        self.assertEqual(set(got), {"2", "11"})
        self.assertEqual(calls, ["20261201", "20261130", "20261129"])     # 다 찾으면 멈춤

    def test_pick_skips_posted_opinion_missing_and_bad_photo(self):
        q = se.popular_queue()
        arts = {"2": se._article(_item("2", "유튜버 여행")),
                "3": se._article(_item("3", "샤워 영상", cats=("오피니언,사설,사설",))),   # XML 분류가 오피니언 → 제외
                "11": se._article(_item("11", "흉기 사건", w=300)),                     # 사진 작음 → 제외
                "21": se._article(_item("21", "국민배당"))}
        a = se.pick_popular(q, arts, skip_ids={"N2"})                                    # 홈 2위는 이미 올림
        self.assertEqual((a["key"], a["group"]), ("21", "정치 1위"))                       # 사건사고는 빼지 않지만 사진에서 걸림
        self.assertIsNone(se.pick_popular(q, {}, set()))

    def test_auto_post_ent_uses_popular(self):
        roots = {"20261201": _root([_item("2", "유튜버 여행"), _item("3", "샤워 영상")])}
        with mock.patch.object(se, "_xml_root", side_effect=lambda d: roots.get(d)), \
             mock.patch.object(se, "load_state", return_value={"2026-12-01_awm": [{"id": "N2"}]}), \
             mock.patch.object(se, "build_post", side_effect=RuntimeError("stop")) as bp:
            with self.assertRaises(RuntimeError):
                se.auto_post({"kind": "ent", "date": "2026-12-01", "now": "2026-12-01T10:00:00", "dry_run": True})
        self.assertEqual(bp.call_args[0][0]["key"], "3")                                 # 다른 채널에 나간 2위는 건너뜀


if __name__ == "__main__":
    unittest.main()
