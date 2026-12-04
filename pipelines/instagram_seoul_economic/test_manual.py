"""바로 게시 사이트 — 다른 매체 기사 직접 입력(12/4) 단위 테스트. AWS·AI·인스타 호출 없음(S3는 메모리 흉내).

    python -m pytest pipelines/instagram_seoul_economic/test_manual.py
"""
import base64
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
_spec = importlib.util.spec_from_file_location("se_manual", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)

PID = "b" * 32
BODY = "테스트 기사 본문입니다. 가상의 회사 A가 올해 매출 1200억 원을 기록했다고 밝혔습니다. " * 3


class FakeS3:
    def __init__(self):
        self.objs = {}

    def put_object(self, Bucket, Key, Body, **kw):  # noqa: N803
        self.objs[Key] = Body if isinstance(Body, bytes) else Body.encode()

    def get_object(self, Bucket, Key):  # noqa: N803
        if Key not in self.objs:
            raise se.ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        return {"Body": io.BytesIO(self.objs[Key])}


def data_url(w=1200, h=800, fmt="JPEG", mime="jpeg"):
    buf = io.BytesIO()
    Image.new("RGB", (w, h), "gray").save(buf, fmt)
    return f"data:image/{mime};base64," + base64.b64encode(buf.getvalue()).decode()


def manual(**kw):
    m = {"title": "가상의 회사 A, 매출 1200억 원", "sub_title": "", "content": BODY, "outlet": "테스트일보",
         "reporter": "", "link": "https://example.com/news/1", "photo_credit": "연합뉴스"}
    m.update(kw)
    return m


class FieldTest(unittest.TestCase):
    def test_required(self):
        for k, name in (("title", "기사 제목"), ("content", "기사 본문"), ("outlet", "언론사 이름"), ("photo_credit", "사진 출처")):
            with self.assertRaises(se.UserError) as c:
                se.ext_fields(manual(**{k: "  "}))
            self.assertIn(name, str(c.exception))

    def test_limits(self):
        with self.assertRaises(se.UserError):
            se.ext_fields(manual(content="가" * (se.EXT_BODY_MAX + 1)))
        with self.assertRaises(se.UserError):
            se.ext_fields(manual(content="짧은 본문"))
        with self.assertRaises(se.UserError):
            se.ext_fields(manual(link="javascript:alert(1)"))
        self.assertEqual(se.ext_fields(manual(link=""))["link"], "")        # 링크는 선택

    def test_id_stable(self):
        a = se.ext_id("가상의 회사 A, 매출 1200억 원", "테스트일보")
        self.assertEqual(a, se.ext_id("가상의 회사 A 매출 1200억 원", " 테스트일보 "))   # 띄어쓰기·문장부호 무시
        self.assertNotEqual(a, se.ext_id("가상의 회사 A, 매출 1200억 원", "다른일보"))
        self.assertTrue(a.startswith("ext_"))


class PhotoTest(unittest.TestCase):
    def test_accepts_formats(self):
        for fmt, mime in (("JPEG", "jpeg"), ("PNG", "png"), ("WEBP", "webp")):
            jpeg, w = se.ext_photo(data_url(fmt=fmt, mime=mime))
            self.assertEqual(w, 1200)
            self.assertEqual(Image.open(io.BytesIO(jpeg)).format, "JPEG")

    def test_small_photo_allowed_with_warning(self):
        jpeg, w = se.ext_photo(data_url(300, 200))                       # 작아도 거절하지 않음(12/4)
        self.assertEqual(w, 300)
        self.assertIn("300px", se.ext_photo_warning(w))
        self.assertEqual(se.ext_photo_warning(800), "")

    def test_rejects_non_image(self):
        with self.assertRaises(se.UserError):
            se.ext_photo("data:image/jpeg;base64," + base64.b64encode(b"not an image").decode())
        with self.assertRaises(se.UserError):
            se.ext_photo("")
        with self.assertRaises(se.UserError):
            se.ext_photo("data:text/plain;base64,aGVsbG8=")


class CaptionTest(unittest.TestCase):
    def art(self, **kw):
        return se.external_article(se.ext_fields(manual(**kw)), "s3://b/k.jpg", 1200)

    def test_citation(self):
        a = self.art()
        self.assertEqual(se.ext_citation(a), "📰 출처: 테스트일보 「가상의 회사 A, 매출 1200억 원」 https://example.com/news/1")
        self.assertEqual(se.ext_citation(self.art(link="")), "📰 출처: 테스트일보 「가상의 회사 A, 매출 1200억 원」")
        self.assertEqual(a["credit_line"], "사진=연합뉴스")
        self.assertEqual(self.art(photo_credit="사진=게티이미지뱅크")["credit_line"], "사진=게티이미지뱅크")

    def test_all_channels_get_source_line(self):
        a = self.art()
        for kind in ("front", "cojuboo", "daily"):
            cap = se.assemble_caption("본문", a["credit_line"], kind, ["태그"], se.ext_citation(a), always_cite=True)
            self.assertIn("사진=연합뉴스\n📰 출처: 테스트일보", cap)
            self.assertTrue(cap.endswith("#태그"))
        # 서울경제 기사 경제용 캡션은 그대로(출처 줄 없음)
        self.assertNotIn("📰", se.assemble_caption("본문", "사진=연합뉴스", "daily", ["태그"], "📰 서울경제"))

    def test_kind_by_channel(self):
        a = self.art()
        with mock.patch.object(se, "load_state", return_value={}):
            self.assertEqual(se._manual_article("", "seoul_economic", False, a)[4], "front")
            self.assertEqual(se._manual_article("", "co.ju.boo", False, a)[4], "cojuboo")
            self.assertEqual(se._manual_article("", "awsomemoney_official", False, a)[4], "front")
            self.assertEqual(se._manual_article("", "seoul_economic_daily", False, a)[4], "daily")

    def test_dup_across_channels(self):
        a = self.art()
        state = {"2026-12-04_manual": [{"id": a["id"], "title": a["title"], "link": "L"}]}
        with mock.patch.object(se, "load_state", return_value=state):
            with self.assertRaises(se.UserError):
                se._manual_article("", "seoul_economic_daily", False, a)

    def test_number_check_uses_pasted_text(self):
        a = self.art()
        self.assertEqual(se.copy_problems({"title1": "매출 1200억 원", "title2": "", "caption": ""}, a, "front"), [])
        p = se.copy_problems({"title1": "매출 9999억 원", "title2": "", "caption": ""}, a, "front")
        self.assertTrue(any("9999" in x for x in p))

    def test_prompt_label(self):
        a = self.art()
        self.assertEqual(a["prompt_label"], "테스트일보 기사(사람이 본문을 붙여 넣음)")


class FlowTest(unittest.TestCase):
    """접수(사진·입력 보관) → 비동기 작업(보관본으로 기사 복원) → 게시(고친 캡션에 출처가 다시 붙지 않음)."""

    def setUp(self):
        self.s3 = FakeS3()
        self.lam = mock.MagicMock()
        self.patches = [mock.patch.object(se, "s3", self.s3), mock.patch.object(se, "_lambda_client", self.lam),
                        mock.patch.object(se, "load_state", return_value={}),
                        mock.patch.object(se, "_publish_manual",
                                          return_value=("media/x.jpg", "https://www.instagram.com/p/X/"))]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()

    def test_start_stores_and_passes_only_pid(self):
        r = se.prepare_start("", "seoul_economic_daily", False, PID, manual=manual(), photo=data_url())
        self.assertEqual(r, {"prepare_id": PID, "status": "working"})
        self.assertIn(f"{se.PREVIEW_PREFIX}/{PID}/upload.jpg", self.s3.objs)
        payload = json.loads(self.lam.invoke.call_args.kwargs["Payload"])
        self.assertTrue(payload["manual"])
        self.assertNotIn("photo", payload)                                # 이벤트(256KB)엔 사진을 싣지 않는다
        a = se.ext_load(PID)
        self.assertEqual(a["photo_url"], f"s3://{se.S3_BUCKET}/{se.PREVIEW_PREFIX}/{PID}/upload.jpg")
        self.assertEqual(se.photo_bytes(a["photo_url"])[:2], b"\xff\xd8")   # 보관한 사진을 S3에서 읽는다

    def test_start_rejects_bad_input_before_job(self):
        with self.assertRaises(se.UserError):
            se.prepare_start("", "seoul_economic", False, PID, manual=manual(title=""), photo=data_url())
        with self.assertRaises(se.UserError):
            se.prepare_start("", "seoul_economic", False, PID, manual=manual(), photo="data:image/jpeg;base64,AAAA")
        self.lam.invoke.assert_not_called()

    def test_job_and_publish_edited_caption_not_appended_twice(self):
        se.prepare_start("", "seoul_economic", False, PID, manual=manual(), photo=data_url(400, 300))
        g = {"candidates": [{"title1": "가상의 회사 A", "title2": f"매출 1200억 원 {i}", "focus_x": 0.5} for i in range(4)],
             "caption": "가상의 회사 A가 매출 1200억 원을 기록했습니다.", "hashtags": ["회사A"]}
        with mock.patch.object(se, "write_candidates", return_value=g), \
             mock.patch.object(se, "make_image", return_value=Image.new("RGB", (1080, 1350))):
            body = se.prepare_job(PID, "", "seoul_economic", False, manual=True)
        self.assertEqual(body["status"], "ready", body)
        self.assertEqual(body["article"]["outlet"], "테스트일보")
        self.assertTrue(any("400px" in w for w in body["warnings"]))     # 작은 사진 경고(막지 않음)
        cap = body["candidates"][0]["caption"]
        self.assertIn("사진=연합뉴스\n📰 출처: 테스트일보 「가상의 회사 A, 매출 1200억 원」 https://example.com/news/1\n\n#회사A", cap)
        meta = json.loads(self.s3.objs[f"{se.PREVIEW_PREFIX}/{PID}.json"])
        self.assertEqual(meta["url"], "https://example.com/news/1")
        self.assertEqual(meta["external"], {"outlet": "테스트일보"})
        # 사람이 출처 줄을 고쳐서 올리면 그대로 — 다시 덧붙이지 않는다
        edited = cap.replace("📰 출처: 테스트일보", "📰 출처: 테스트일보(수정)")
        r = se.publish(PID, 1, caption=edited)
        self.assertEqual(r["caption"], edited)
        self.assertEqual(r["caption"].count("📰"), 1)
        self.assertEqual(r["caption"].count("사진="), 1)
        call = se._publish_manual.call_args
        self.assertEqual(call.args[1], edited)
        self.assertEqual(call.args[-1], {"edited": True, "outlet": "테스트일보"})

    def test_history_shows_outlet(self):
        state = {"2026-12-04_daily_manual": [{"id": "ext_1", "title": "제목", "link": "L", "at": "10:00",
                                              "outlet": "테스트일보"}],
                 "2026-12-04_manual": [{"id": "A1", "title": "서경 기사", "link": "L2", "at": "09:00"}]}
        with mock.patch.object(se, "load_state", return_value=state):
            rows = se.history()
        self.assertEqual(rows[0]["title"], "[테스트일보] 제목")
        self.assertEqual(rows[1]["title"], "서경 기사")

    def test_router_manual(self):
        ev = {"requestContext": {"http": {"method": "POST"}}, "rawPath": "/prepare", "headers": {"x-upload-key": "k"},
              "body": json.dumps({"manual": manual(), "photo": data_url(), "channel": "co.ju.boo", "prepare_id": PID})}
        with mock.patch.object(se, "_upload_key", return_value="k"):
            r = se.http_router(ev)
        self.assertEqual(r["statusCode"], 202, r["body"])
        self.assertEqual(json.loads(self.lam.invoke.call_args.kwargs["Payload"])["channel"], "co.ju.boo")

    def test_link_flow_unchanged(self):
        art = {"id": "A1", "title": "t", "photo_url": "https://img/1.jpg", "categories": []}
        with mock.patch.object(se, "article_key", return_value="1"), mock.patch.object(se, "find_in_xml", return_value=art):
            se.prepare_start("https://www.sedaily.com/article/1", "seoul_economic", False, PID)
        payload = json.loads(self.lam.invoke.call_args.kwargs["Payload"])
        self.assertNotIn("manual", payload)
        self.assertEqual(payload["url"], "https://www.sedaily.com/article/1")


if __name__ == "__main__":
    unittest.main()
