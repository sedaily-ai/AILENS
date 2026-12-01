"""게시 기록 동시 저장 테스트(12/1 사고 — 같은 시각 두 실행이 서로의 기록을 덮어씀). AWS 호출 없음.

    python -m pytest pipelines/instagram_seoul_economic/test_state.py
"""
import importlib.util
import io
import json
import os
import unittest
from pathlib import Path
from unittest import mock

from botocore.exceptions import ClientError, ParamValidationError

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se_state", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)


class FakeS3:
    """ETag·If-Match를 흉내 내는 S3. before_put이 있으면 첫 put 직전에 한 번 불러 '다른 실행'이 끼어들게 한다."""

    def __init__(self, state, conditional=True):
        self.body, self.ver, self.conditional, self.before_put, self.puts = json.dumps(state).encode(), 1, conditional, None, 0

    def get_object(self, Bucket, Key):
        return {"Body": io.BytesIO(self.body), "ETag": f'"v{self.ver}"'}

    def put_object(self, Bucket, Key, Body, ContentType=None, **cond):
        if cond and not self.conditional:
            raise ParamValidationError(report="Unknown parameter IfMatch")
        if self.before_put:
            hook, self.before_put = self.before_put, None
            hook()
        if "IfMatch" in cond and cond["IfMatch"] != f'"v{self.ver}"':
            raise ClientError({"Error": {"Code": "PreconditionFailed"}}, "PutObject")
        self.body, self.ver, self.puts = Body, self.ver + 1, self.puts + 1

    def state(self):
        return json.loads(self.body)


OLD = {"2026-12-01": [{"id": "F1"}], "2026-12-01_awm": [{"id": "A1"}]}


class StateTest(unittest.TestCase):
    def run_race(self, conditional=True):
        fake = FakeS3(OLD, conditional)
        with mock.patch.object(se, "s3", fake), mock.patch.object(se.time, "sleep"):
            # 12시처럼: 어썸머니(A2) 저장 직전에 1면(F2)이 먼저 저장 — 둘 다 같은 옛 기록을 보고 시작했다
            fake.before_put = lambda: se.update_state(se.add_row("2026-12-01", {"id": "F2"}))
            se.update_state(se.add_row("2026-12-01_awm", {"id": "A2"}))
        st = fake.state()
        self.assertEqual([d["id"] for d in st["2026-12-01"]], ["F1", "F2"])
        self.assertEqual([d["id"] for d in st["2026-12-01_awm"]], ["A1", "A2"])

    def test_concurrent_saves_keep_both_if_match(self):
        self.run_race(conditional=True)

    def test_without_if_match_keeps_own_row(self):
        # 런타임 botocore가 IfMatch를 모를 때의 대비책: 적어도 내 줄은 남는다(다른 실행 줄까지 지키는 건 IfMatch가 있어야 함)
        fake = FakeS3(OLD, conditional=False)
        with mock.patch.object(se, "s3", fake), mock.patch.object(se.time, "sleep"):
            se.update_state(se.add_row("2026-12-01_awm", {"id": "A2"}))
        self.assertEqual([d["id"] for d in fake.state()["2026-12-01_awm"]], ["A1", "A2"])

    def test_add_row_and_failed_idempotent(self):
        st = {}
        se.add_row("k", {"id": "X"})(st); se.add_row("k", {"id": "X"})(st)
        se.add_failed("k", "Y")(st); se.add_failed("k", "Y")(st)
        self.assertEqual(st, {"k": [{"id": "X"}], "k_failed": ["Y"]})

    def test_auto_post_appends_to_latest(self):
        # 자동 게시가 시작할 때 읽은 기록(옛것)이 아니라, 저장 직전 최신 기록에 자기 줄만 더하는지
        fake = FakeS3(OLD)
        cands = [{"id": "C9", "title": "주식 기사", "group": "주식", "page": 17, "at": "2026-11-30 18:00:00", "top": True}]
        def publish(*a, **k):
            se.update_state(se.add_row("2026-12-01_ent", {"id": "E1"}))   # 게시하는 동안 다른 실행이 기록
            return "https://ig/p/C9"
        with mock.patch.object(se, "s3", fake), mock.patch.object(se, "cojuboo_candidates", return_value=cands), \
             mock.patch.object(se, "build_post", return_value=(b"j", "cap", {"title1": "a", "title2": "b", "focus_x": 0.5})), \
             mock.patch.object(se, "publish_single", side_effect=publish), mock.patch.object(se, "get_token", return_value="t"):
            se.auto_post({"kind": "cojuboo", "topic": "주식", "date": "2026-12-01"})
        st = fake.state()
        self.assertEqual([d["id"] for d in st["2026-12-01_ent"]], ["E1"])
        self.assertEqual([d["id"] for d in st["2026-12-01_cojuboo"]], ["C9"])
        self.assertEqual([d["id"] for d in st["2026-12-01"]], ["F1"])


if __name__ == "__main__":
    unittest.main()
