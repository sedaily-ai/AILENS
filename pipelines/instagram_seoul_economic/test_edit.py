"""바로 게시 사이트 — 카드 제목·캡션 직접 수정(12/1) 단위 테스트. AWS·AI·인스타 호출 없음(S3는 메모리 흉내).

    python -m pytest pipelines/instagram_seoul_economic/test_edit.py
"""
import importlib.util
import io
import json
import os
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock

from PIL import Image

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se_edit", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)


class FakeS3:
    """put_object·get_object만 흉내(Key → bytes)."""
    def __init__(self):
        self.objs = {}

    def put_object(self, Bucket, Key, Body, **kw):  # noqa: N803
        self.objs[Key] = Body if isinstance(Body, bytes) else Body.encode()

    def get_object(self, Bucket, Key):  # noqa: N803
        if Key not in self.objs:
            raise se.ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        return {"Body": io.BytesIO(self.objs[Key])}


PID = "a" * 32
CAP = "본문\n\n사진=연합뉴스\n📰 출처\n\n#태그"


def _photo_bytes():
    buf = io.BytesIO()
    Image.new("RGB", (1200, 800), "gray").save(buf, "JPEG")
    return buf.getvalue()


class EditTest(unittest.TestCase):
    def setUp(self):
        self.s3 = FakeS3()
        meta = {"created": datetime.now(se.KST).isoformat(timespec="seconds"), "channel": "seoul_economic",
                "kind": "front", "url": "https://www.sedaily.com/article/1", "force": False, "date": "2026-12-01",
                "article": {"id": "A1", "title": "기사", "url": "https://www.sedaily.com/article/1"},
                "candidates": [{"n": 1, "title1": "AI 제목", "title2": "둘째 줄", "photo": 1, "caption": CAP,
                                "focus_x": 0.4, "photo_url": "https://img/1.jpg"}]}
        self.s3.objs[f"{se.PREVIEW_PREFIX}/{PID}.json"] = json.dumps(meta, ensure_ascii=False).encode()
        self.s3.objs[f"{se.PREVIEW_PREFIX}/{PID}/1.jpg"] = b"AI-CARD"
        self.patches = [mock.patch.object(se, "s3", self.s3),
                        mock.patch.object(se, "http_bytes", return_value=_photo_bytes()),
                        mock.patch.object(se, "make_image", return_value=Image.new("RGB", (1080, 1350))),
                        mock.patch.object(se, "load_state", return_value={}),
                        mock.patch.object(se, "_publish_manual",
                                          return_value=("media/x.jpg", "https://www.instagram.com/p/X/"))]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()

    def meta(self):
        return json.loads(self.s3.objs[f"{se.PREVIEW_PREFIX}/{PID}.json"])

    def test_render_redraws_with_edited_title(self):
        r = se.render(PID, 1, "  고친   제목 ", "李대통령 방문")
        self.assertEqual((r["title1"], r["title2"]), ("고친 제목", "李대통령 방문"))   # 공백 정리, 한자는 그대로(12/1 대체 글꼴)
        self.assertTrue(r["image"].startswith("data:image/jpeg;base64,"))
        args = se.make_image.call_args[0]
        self.assertEqual((args[1], args[2], args[3]), ("고친 제목", "李대통령 방문", 0.4))   # 같은 사진 위치(focus_x)
        self.assertIn(f"{se.PREVIEW_PREFIX}/{PID}/1.edit.jpg", self.s3.objs)
        self.assertEqual(self.meta()["edits"]["1"], {"title1": "고친 제목", "title2": "李대통령 방문"})

    def test_hanja_rejected(self):
        with self.assertRaises(se.UserError):
            se.render(PID, 1, "龘 방문", "둘째 줄")
        with self.assertRaises(se.UserError):
            se.publish(PID, 1, title1="龘 방문", title2="둘째 줄")
        se._publish_manual.assert_not_called()

    def test_empty_title_rejected(self):
        with self.assertRaises(se.UserError):
            se.render(PID, 1, " ", "둘째 줄")

    def test_publish_edited_uses_rendered_card_and_caption(self):
        se.render(PID, 1, "고친 제목", "둘째 줄")
        edited_jpeg = self.s3.objs[f"{se.PREVIEW_PREFIX}/{PID}/1.edit.jpg"]
        se.make_image.reset_mock()
        r = se.publish(PID, 1, title1="고친 제목", title2="둘째 줄", caption="새 캡션  \r\n\r\n\r\n\r\n#태그")
        jpeg, cap = se._publish_manual.call_args[0][0], se._publish_manual.call_args[0][1]
        self.assertEqual(jpeg, edited_jpeg)                      # 미리보기로 그린 카드 그대로(다시 안 그림)
        se.make_image.assert_not_called()
        self.assertEqual(cap, "새 캡션\n\n#태그")                  # 줄 끝 공백·빈 줄 정리
        self.assertEqual(se._publish_manual.call_args[0][8], {"edited": True})
        self.assertTrue(r["edited"])
        self.assertEqual(r["card_title"], ["고친 제목", "둘째 줄"])

    def test_publish_edited_without_preview_redraws(self):
        se.publish(PID, 1, title1="바로 고친 제목", title2="둘째 줄")
        se.make_image.assert_called_once()
        self.assertEqual(se._publish_manual.call_args[0][1], CAP)  # 캡션은 그대로

    def test_caption_cut_to_2200(self):
        se.publish(PID, 1, caption="가" * 3000)
        self.assertEqual(len(se._publish_manual.call_args[0][1]), 2200)
        self.assertEqual(se._publish_manual.call_args[0][0], b"AI-CARD")   # 제목 안 고침 → AI 카드

    def test_no_edit_same_as_before(self):
        r = se.publish(PID, 1, title1="AI 제목", title2="둘째 줄", caption=CAP)   # 화면은 늘 값을 보냄
        self.assertEqual(se._publish_manual.call_args[0][0], b"AI-CARD")
        self.assertEqual(se._publish_manual.call_args[0][1], CAP)
        self.assertIsNone(se._publish_manual.call_args[0][8])
        self.assertFalse(r["edited"])
        se.publish(PID, 1)                                                # 두 번 눌러도 한 번만
        self.assertEqual(se._publish_manual.call_count, 1)

    def test_old_card_without_photo_url(self):
        m = self.meta()
        del m["candidates"][0]["photo_url"]
        self.s3.objs[f"{se.PREVIEW_PREFIX}/{PID}.json"] = json.dumps(m, ensure_ascii=False).encode()
        with self.assertRaises(se.UserError):
            se.render(PID, 1, "고친 제목", "둘째 줄")

    def test_render_route_needs_password(self):
        ev = {"requestContext": {"http": {"method": "POST"}}, "rawPath": "/render", "headers": {}, "body": "{}"}
        with mock.patch.object(se, "_upload_key", return_value="pw"), mock.patch.object(se.time, "sleep"):
            self.assertEqual(se.http_router(ev)["statusCode"], 401)
            ev["headers"] = {"X-Upload-Key": "pw"}
            ev["body"] = json.dumps({"prepare_id": PID, "choice": 1, "title1": "고친 제목", "title2": "둘째 줄"})
            r = se.http_router(ev)
        self.assertEqual(r["statusCode"], 200)
        self.assertEqual(json.loads(r["body"])["title1"], "고친 제목")


if __name__ == "__main__":
    unittest.main()
