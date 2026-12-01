"""직접 올리기 '카드 후보 3개' 단위 테스트 — AWS·AI 호출 없음.

    python -m unittest pipelines/instagram_seoul_economic/test_pick.py
"""
import importlib.util
import json
import os
import unittest
from pathlib import Path
from unittest import mock

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)

ART = {"id": "X1", "key": "1", "title": "현대글로비스, 1만800대 운반선 명명", "sub_title": "길이 230m",
       "content": "현대글로비스가 소형차 1만800대를 실을 수 있는 운반선을 띄웠다. 이규복 대표는 \"독보적 경쟁력을 갖췄다\"고 말했다.",
       "photo_caption": "", "photo_url": "u0", "photo_w": 800,
       "photos": [{"url": "u1", "w": 1200, "caption": "명명식 모습"},
                  {"url": "u2", "w": 500, "caption": "작은 사진"},
                  {"url": "u3", "w": 1000, "caption": "운반선 그래픽"},
                  {"url": "u4", "w": 900, "caption": "선박 전경"}]}


class PickTest(unittest.TestCase):
    def test_usable_photos_filters_small_and_graphic(self):
        self.assertEqual([p["url"] for p in se.usable_photos(ART)], ["u1", "u4"])

    def test_usable_photos_falls_back_to_main(self):
        art = {**ART, "photos": [{"url": "u2", "w": 300, "caption": ""}]}
        self.assertEqual([p["url"] for p in se.usable_photos(art)], ["u0"])

    def test_photo_rotation(self):
        self.assertEqual([se.photo_for(k, 2) for k in range(4)], [0, 1, 0, 1])
        self.assertEqual([se.photo_for(k, 1) for k in range(3)], [0, 0, 0])

    def test_screen_keeps_three_and_drops_bad_numbers(self):
        g = {"candidates": [
            {"title1": "글로비스 운반선", "title2": "3만대 싣는다", "focus_x": 0.3},      # 기사에 없는 숫자 → 탈락
            {"title1": "현대글로비스", "title2": "1만800대 운반선", "focus_x": 0.5},
            {"title1": "이규복 대표", "title2": "\"독보적 경쟁력 갖췄다\"", "focus_x": 0.7},
            {"title1": "길이 230m", "title2": "세계 최대 운반선", "focus_x": 2},          # 예비(4번째)
        ]}
        good, probs = se.screen_candidates(g, ART, "front", 2)
        self.assertEqual(len(good), 3)
        self.assertTrue(any("3만" in p for p in probs))
        self.assertEqual([c["photo"] for c in good], [1, 0, 1])                       # 후보 2·3·4의 사진 번호
        self.assertEqual(good[2]["focus_x"], 1.0)

    def test_screen_cojuboo_blocks_advice(self):
        g = {"candidates": [{"title1": "글로비스 주식", "title2": "지금 사야 할 때", "focus_x": 0.5}]}
        good, probs = se.screen_candidates(g, ART, "cojuboo", 1)
        self.assertEqual(good, [])
        self.assertTrue(any("투자 권유" in p for p in probs))

    def test_merge_dedupes(self):
        a = [{"title1": "a", "title2": "b"}]
        out = se._merge(a, [{"title1": "a", "title2": "b"}, {"title1": "c", "title2": "d"}])
        self.assertEqual([(c["title1"], c["title2"]) for c in out], [("a", "b"), ("c", "d")])

    def test_caption_credit_follows_photo(self):
        cap = se.assemble_caption("본문", "사진=현대글로비스", "cojuboo", ["글로비스"])
        self.assertIn("사진=현대글로비스\n원문: 서울경제신문\n" + se.COJUBOO_DISCLAIMER, cap)
        self.assertTrue(cap.endswith("#글로비스"))


def _ev(method, path, body=None, key="", qs=None):
    return {"requestContext": {"http": {"method": method}}, "rawPath": path, "headers": {"x-upload-key": key},
            "body": json.dumps(body or {}), "queryStringParameters": qs}


class RouterTest(unittest.TestCase):
    def setUp(self):
        se._upload_key_cache.update({"v": "pw", "at": 1e18})
        self._sleep, se.time.sleep = se.time.sleep, lambda s: None

    def tearDown(self):
        se.time.sleep = self._sleep

    def test_new_paths_need_password(self):
        for m, p in (("POST", "/prepare"), ("POST", "/publish"), ("GET", "/prepare")):
            self.assertEqual(se.http_router(_ev(m, p, key="wrong"))["statusCode"], 401, p)

    def test_prepare_poll_states_and_bad_id(self):
        orig = se.prepare_result
        try:
            for state, code in (({"status": "working", "elapsed": 5}, 202), ({"status": "ready", "candidates": []}, 200),
                                ({"status": "error", "error": "x"}, 400), (None, 404)):
                se.prepare_result = lambda pid, s=state: s
                r = se.http_router(_ev("GET", "/prepare", key="pw", qs={"id": "a" * 32}))
                self.assertEqual(r["statusCode"], code, state)
            r = se.http_router(_ev("GET", "/prepare", key="pw", qs={"id": "../x"}))
            self.assertEqual(r["statusCode"], 400)
        finally:
            se.prepare_result = orig

    def test_prepare_post_is_async(self):
        """POST /prepare는 링크만 확인하고 같은 Lambda를 비동기(Event)로 불러 바로 202."""
        from unittest import mock
        fake = mock.Mock()
        with mock.patch.object(se, "_manual_article", return_value=None) as ma, \
             mock.patch.object(se, "_write_status") as ws, mock.patch.object(se, "_lambda_client", fake), \
             mock.patch.object(se, "prepare") as heavy:
            r = se.http_router(_ev("POST", "/prepare", {"url": "https://www.sedaily.com/article/1",
                                                        "channel": "co.ju.boo", "prepare_id": "b" * 32}, key="pw"))
        self.assertEqual(r["statusCode"], 202)
        self.assertEqual(json.loads(r["body"]), {"prepare_id": "b" * 32, "status": "working"})
        heavy.assert_not_called()                                  # 무거운 생성은 여기서 안 함
        ma.assert_called_once()
        self.assertEqual(ws.call_args[0][1]["status"], "working")
        kw = fake.invoke.call_args.kwargs
        self.assertEqual(kw["InvocationType"], "Event")
        self.assertEqual(json.loads(kw["Payload"])["action"], "prepare_job")

    def test_prepare_post_bad_link_is_400(self):
        from unittest import mock
        with mock.patch.object(se, "_manual_article", side_effect=se.UserError("서울경제 기사 링크가 아니에요.")), \
             mock.patch.object(se, "_write_status") as ws:
            r = se.http_router(_ev("POST", "/prepare", {"url": "x"}, key="pw"))
        self.assertEqual(r["statusCode"], 400)
        ws.assert_not_called()

    def test_prepare_job_writes_ready_or_error(self):
        from unittest import mock
        with mock.patch.object(se, "prepare", return_value={"prepare_id": "c" * 32, "candidates": []}), \
             mock.patch.object(se, "_write_status") as ws:
            se.prepare_job("c" * 32, "u", "seoul_economic", False)
        self.assertEqual(ws.call_args[0][1]["status"], "ready")
        with mock.patch.object(se, "prepare", side_effect=se.UserError("이미 올린 기사예요")), \
             mock.patch.object(se, "_write_status") as ws:
            se.prepare_job("c" * 32, "u", "seoul_economic", False)
        self.assertEqual(ws.call_args[0][1], {"status": "error", "error": "이미 올린 기사예요"})

    def test_prepare_result_stale(self):
        from unittest import mock
        body = json.dumps({"status": "working", "started": se.time.time() - 999}).encode()
        with mock.patch.object(se, "s3") as s3:
            s3.get_object.return_value = {"Body": mock.Mock(read=lambda: body)}
            self.assertEqual(se.prepare_result("d" * 32)["status"], "error")

    def test_publish_rejects_bad_id(self):
        r = se.http_router(_ev("POST", "/publish", {"prepare_id": "nope", "choice": 1}, key="pw"))
        self.assertEqual(r["statusCode"], 400)


class AccountKeyTest(unittest.TestCase):
    """기록 키 → 계정 판별(11/30 어썸머니 추가). 어썸머니 기록이 서울경제 중복 목록에 섞이면 안 된다."""

    def test_account_of_key(self):
        cases = {"2026-11-30": "seoul_economic", "2026-11-30_ent": "seoul_economic",
                 "2026-11-30_manual": "seoul_economic", "2026-11-30_failed": "seoul_economic",
                 "2026-11-30_cojuboo": "co.ju.boo", "2026-11-30_cojuboo_manual": "co.ju.boo",
                 "2026-11-30_cojuboo_failed": "co.ju.boo",
                 "2026-11-30_awm_manual": "awsomemoney_official"}
        for k, want in cases.items():
            self.assertEqual(se.account_of_key(k), want, k)

    def test_dup_across_all_accounts(self):
        state = {"2026-11-30_awm_manual": [{"id": "A1", "link": "l1"}],
                 "2026-11-30": [{"id": "S1", "link": "l2"}],
                 "2026-11-30_cojuboo": [{"id": "C1", "link": "l3"}],
                 "2026-11-30_cojuboo_failed": ["F1"]}
        for art_id, ch in [("A1", "seoul_economic"), ("S1", "awsomemoney_official"), ("C1", "awsomemoney_official"),
                           ("A1", "awsomemoney_official"), ("S1", "seoul_economic"), ("C1", "seoul_economic")]:
            with self.assertRaises(se.UserError, msg=(art_id, ch)):
                se._check_dup(state, art_id, ch, False)               # 12/1: 세 계정 어디든 올렸으면 막음
        se._check_dup(state, "F1", "co.ju.boo", False)                # 실패 기록은 중복 아님
        se._check_dup(state, "N1", "co.ju.boo", False)
        se._check_dup(state, "A1", "seoul_economic", True)            # force면 허용

    def test_auto_skips_other_account_posts(self):
        state = {"2026-12-01": [{"id": "N4"}]}                        # 서울경제에 나간 기사
        cands = [{"id": "N4", "title": "코인 기사", "group": "코인", "page": 22, "at": "2026-11-30 18:00:00"},
                 {"id": "N5", "title": "주식 기사", "group": "주식", "page": 18, "at": "2026-11-30 18:00:00"}]
        with mock.patch.object(se, "load_state", return_value=state), \
             mock.patch.object(se, "cojuboo_candidates", return_value=cands), \
             mock.patch.object(se, "build_post", side_effect=RuntimeError("stop")) as bp:
            with self.assertRaises(RuntimeError):
                se.auto_post({"kind": "cojuboo", "topic": "코인", "date": "2026-12-01", "dry_run": True})
        self.assertEqual(bp.call_args[0][0]["id"], "N5")

    def test_channel_config(self):
        ch = se.CHANNELS["awsomemoney_official"]
        self.assertEqual(ch["ig"], "17841457699213582")
        self.assertEqual(ch["manual"], "_awm_manual")
        self.assertEqual(se.STATE_KINDS["_awm_manual"], ("awsomemoney_official", "직접"))

    def test_history_filters_awm(self):
        state = {"2026-11-30_awm_manual": [{"id": "A1", "title": "a", "link": "l1", "at": "11:00"}],
                 "2026-11-30": [{"id": "S1", "title": "s", "link": "l2", "at": "06:00"}]}
        orig = se.load_state
        se.load_state = lambda: state
        try:
            rows = se.history(channel="awsomemoney_official")
            self.assertEqual([r["title"] for r in rows], ["a"])
            self.assertEqual([r["title"] for r in se.history(channel="seoul_economic")], ["s"])
        finally:
            se.load_state = orig


if __name__ == "__main__":
    unittest.main()
