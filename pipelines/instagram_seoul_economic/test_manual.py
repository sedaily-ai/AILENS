"""바로 게시 사이트 — 다른 매체 기사 직접 입력(12/4) 단위 테스트. AWS·AI·인스타 호출 없음(S3는 메모리 흉내, AI는 가짜 답).
칸별 입력(예전 화면, 서버는 계속 받음) + 붙여넣기 1칸(12/4 2차).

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



# ── 붙여넣기 1칸(12/4 2차) — 가상의 기사 페이지(광고·구독·관련뉴스·저작권 줄·사진 설명 포함) ──
TITLE = "가상의 회사 A, 올해 매출 1200억 원 돌파"
SUB = "신제품 효과로 작년보다 30% 늘어"
PARAS = ["가상의 회사 A가 올해 매출 1200억 원을 넘겼다고 4일 밝혔다. 작년보다 30% 늘어난 수치다. "
         "회사가 세워진 뒤 가장 많은 매출이며, 영업이익도 함께 늘어난 것으로 알려졌다.",
         "회사 측은 신제품 판매가 늘어난 덕분이라고 설명했다. 특히 온라인 판매가 크게 늘었고, "
         "지방 매장에서도 주문이 이어졌다고 덧붙였다. 연말 할인 행사도 매출을 끌어올린 것으로 보인다.",
         "내년에는 해외 시장에도 진출할 계획이다. 회사 관계자는 \"첫 해외 매장은 내년 상반기에 열 예정\"이라며 "
         "\"현지 직원도 새로 뽑을 것\"이라고 말했다.",
         "업계에서는 가상의 회사 A의 성장세가 내년에도 이어질 것으로 보고 있다. 다만 원자재 값이 오르는 점은 부담으로 꼽힌다."]
PASTE = "\n".join([
    "테스트일보 로그인 회원가입 전체메뉴",                       # S1
    "광고 지금 가입하면 첫 달 무료! 테스트페이 이벤트",              # S2
    "경제 > 산업",                                            # S3
    TITLE,                                                   # S4
    SUB,                                                     # S5
    "입력 2026.12.04 09:00",                                  # S6
    "구독 좋아요 공유하기",                                     # S7
    "가상의 회사 A 본사 전경. 홍길동 기자",                        # S8
    "", PARAS[0], "", PARAS[1], "", PARAS[2], "", PARAS[3], "",   # S9~12
    "김가상 기자 fake@example.com",                            # S13
    "관련뉴스",                                               # S14
    "가상의 회사 B, 신공장 착공",                                # S15
    "가상의 회사 C, 대표 교체",                                  # S16
    "많이 본 뉴스 1 오늘의 날씨",                                 # S17
    "ⓒ 테스트일보, 무단 전재-재배포 금지",                          # S18
])
FAST = {"title_seg": 4, "sub_title_segs": [5], "body_segs": [[9, 12]],
        "outlet": "테스트일보", "reporter": "김가상 기자", "photo_credit": "홍길동 기자", "link": ""}
SLOW = {"title": TITLE, "sub_title": SUB, "content": PARAS,
        "outlet": "테스트일보", "reporter": "김가상 기자", "photo_credit": "홍길동 기자", "link": ""}
BODY_ALL = "\n\n".join(PARAS)


def ai(g):
    """bedrock.converse 흉내 — 생각 글 뒤에 JSON."""
    text = "생각 끝.\n" + json.dumps(g, ensure_ascii=False)
    return {"output": {"message": {"content": [{"text": text}]}}, "stopReason": "end_turn"}


class PasteExtractTest(unittest.TestCase):
    def ext(self, paste=PASTE, slow=None, **kw):
        """빠른 길 답 = FAST에 kw를 덮은 것. slow를 주면 느린 길 답(두 번째 호출)."""
        answers = [ai({**FAST, **kw})] + ([ai(slow)] if slow is not None else [])
        with mock.patch.object(se.bedrock, "converse", side_effect=answers) as m:
            f = se.ext_extract(se.ext_paste({"paste": paste}))
        self.calls = m.call_args_list
        first = self.calls[0].kwargs
        self.assertIn("S1: ", first["messages"][0]["content"][0]["text"])          # 조각 번호를 붙여 보냄
        self.assertLessEqual(first["inferenceConfig"]["maxTokens"], 4000)          # 빠른 길은 짧은 답만
        return f

    def test_extract_fast(self):
        f = self.ext()
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(f["title"], TITLE)
        self.assertEqual(f["sub_title"], SUB)
        self.assertEqual(f["content"], BODY_ALL)                          # 원래 글을 잘라 씀(글자 그대로)
        for junk in ("광고", "구독", "관련뉴스", "ⓒ", "홍길동"):
            self.assertNotIn(junk, f["content"])
        self.assertEqual((f["outlet"], f["reporter"], f["photo_credit"], f["link"]),
                         ("테스트일보", "김가상 기자", "홍길동 기자", ""))
        a = se.external_article(f, "s3://b/k.jpg", 1200)
        self.assertEqual(a["credit_line"], "사진=홍길동 기자")
        self.assertEqual(se.ext_citation(a), f"📰 출처: 테스트일보 「{TITLE}」")
        self.assertTrue(a["id"].startswith("ext_"))

    def test_segment_numbers_parsing(self):
        self.assertEqual(se._seg_nos([[2, 4], 7, "S9", [5, 5], 3, 99, -1, "x", [8, 1]], 10), [2, 3, 4, 7, 9, 5])
        self.assertEqual(se._seg_nos(3, 10), [3])
        self.assertEqual(se._seg_nos(None, 10), [])

    def test_one_long_line_paste(self):
        # 휴대폰 복사로 줄바꿈이 다 사라진 글 — 긴 줄을 문장 끝에서 조각으로 나눠 번호를 붙인다
        paste = " ".join([TITLE, SUB] + PARAS + ["ⓒ 테스트일보, 무단 전재-재배포 금지"])
        self.assertNotIn("\n", paste)
        segs = se.paste_segments(paste)
        self.assertGreater(len(segs), 5)
        texts = [t for _li, t in segs]
        self.assertTrue(texts[0].startswith(TITLE))
        first_body = next(i for i, t in enumerate(texts, 1) if t.startswith("작년보다"))
        last_body = next(i for i, t in enumerate(texts, 1) if t.endswith("부담으로 꼽힌다."))
        f = self.ext(paste, title_seg=1, title=TITLE, sub_title_segs=[], body_segs=[[first_body, last_body]],
                     reporter="", photo_credit="")
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(f["title"], TITLE)                                 # 제목에 본문이 붙은 조각 → AI가 적은 제목(조각 안에 있을 때만)
        self.assertTrue(f["content"].startswith("작년보다 30% 늘어난 수치다."))
        self.assertTrue(f["content"].endswith("부담으로 꼽힌다."))
        self.assertNotIn("\n", f["content"])                                # 같은 줄 조각은 한 문단으로
        self.assertNotIn("ⓒ", f["content"])

    def test_one_long_line_trims_ad_glued_to_body(self):
        # 12/4 실측: 마침표 없는 광고 문장이 본문 첫 조각에 붙어 옴 → AI가 적은 본문 첫·끝 문장으로 다듬는다
        ad = "삼십억 버는 투자 비법"
        paste = " ".join([TITLE, SUB, ad] + PARAS + ["관련뉴스 가상의 회사 B 신공장 착공"])
        texts = [t for _li, t in se.paste_segments(paste)]
        i0 = next(i for i, t in enumerate(texts, 1) if "작년보다" in t)
        i1 = next(i for i, t in enumerate(texts, 1) if "부담으로" in t)
        f = self.ext(paste, title_seg=1, title=TITLE.replace("“", '"'), sub_title_segs=[],
                     body_segs=[[i0, len(texts)]], body_start="작년보다 30% 늘어난", body_end="부담으로 꼽힌다.",
                     reporter="", photo_credit="")
        self.assertEqual(f["title"], TITLE)                                 # 원래 글자(따옴표 모양 포함)로 잘라 씀
        self.assertTrue(f["content"].startswith("작년보다 30% 늘어난 수치다."), f["content"][:40])
        self.assertTrue(f["content"].endswith("부담으로 꼽힌다."))
        self.assertNotIn("비법", f["content"])
        self.assertNotIn("관련뉴스", f["content"])

    def test_outlet_copyright_mark_stripped(self):
        f = self.ext(outlet="ⓒ 테스트일보, 무단 전재-재배포 금지")
        self.assertEqual(f["outlet"], "테스트일보")

    def test_one_long_line_bad_title_goes_slow(self):
        paste = " ".join([TITLE, SUB] + PARAS)
        f = self.ext(paste, title_seg=1, title="지어낸 제목", body_segs=[[2, 9]], slow={**SLOW, "sub_title": ""})
        self.assertEqual(len(self.calls), 2)
        self.assertEqual(f["title"], TITLE)

    def test_bad_title_seg_falls_back_to_first_segment(self):
        # 실제 붙여넣기는 보통 첫 줄이 제목 — 번호가 없거나 범위 밖이면 첫 조각을 제목으로
        paste = PASTE[PASTE.index(TITLE):]
        for bad in (None, 0, 999, "제목"):
            f = self.ext(paste, title_seg=bad, sub_title_segs=[2], body_segs=[[6, 9]])
            self.assertEqual(f["title"], TITLE)
            self.assertEqual(f["content"], BODY_ALL)

    def test_title_never_from_model_text_on_fast_path(self):
        f = self.ext(title="가상의 회사 A, 사상 최대 실적")              # 빠른 길에선 글자로 준 제목은 무시
        self.assertEqual(f["title"], TITLE)

    def test_invalid_ranges_fall_back_to_slow_path(self):
        # 범위 밖·너무 적은 조각 → 느린 길(옮겨 쓰기)로 자동 전환
        for bad in ([99, [300, 310]], [9], [], "x"):
            f = self.ext(body_segs=bad, slow=SLOW)
            self.assertEqual(len(self.calls), 2)
            self.assertGreater(self.calls[1].kwargs["inferenceConfig"]["maxTokens"], 4000)
            self.assertEqual(f["title"], TITLE)
            self.assertEqual(f["content"], BODY_ALL)

    def test_fast_call_error_falls_back(self):
        with mock.patch.object(se.bedrock, "converse",
                               side_effect=[{"output": {"message": {"content": [{"text": "답 없음"}]}}}, ai(SLOW)]) as m:
            f = se.ext_extract(PASTE)
        self.assertEqual(m.call_count, 2)
        self.assertEqual(f["content"], BODY_ALL)

    def test_slow_path_hallucinated_title_rejected(self):
        with self.assertRaises(se.UserError) as c:
            self.ext(body_segs=[], slow={**SLOW, "title": "가상의 회사 A, 사상 최대 실적"})
        self.assertIn("제목", str(c.exception))

    def test_slow_path_hallucinated_paragraph_dropped(self):
        f = self.ext(body_segs=[], slow={**SLOW, "content": PARAS + ["회사 A는 매출 9999억 원을 목표로 한다고 덧붙였다.",
                                                                   "ⓒ 테스트일보, 무단 전재-재배포 금지"]})
        self.assertNotIn("9999", f["content"])
        self.assertEqual(f["content"], BODY_ALL)

    def test_slow_path_no_real_body_fails(self):
        with self.assertRaises(se.UserError) as c:
            self.ext(body_segs=[], slow={**SLOW, "content": ["글에 없는 문단입니다. 지어낸 내용이 들어 있습니다. 매출 9999억 원을 기록했다고 합니다."]})
        self.assertIn("본문", str(c.exception))

    def test_copyright_segment_dropped_on_fast_path(self):
        f = self.ext(body_segs=[4, 5, [9, 12], 18])                       # 제목·부제·저작권 조각은 본문에서 뺀다
        self.assertEqual(f["content"], BODY_ALL)

    def test_unverified_optional_fields_blanked(self):
        f = self.ext(outlet="다른일보", reporter="이가짜 기자", photo_credit="게티이미지뱅크",
                     link="https://example.com/fake", sub_title_segs=[])
        self.assertEqual([f[k] for k in ("outlet", "reporter", "photo_credit", "link", "sub_title")], [""] * 5)

    def test_missing_outlet_line_without_outlet(self):
        f = self.ext(outlet="")
        a = se.external_article(f, "s3://b/k.jpg", 1200)
        self.assertEqual(se.ext_citation(a), f"📰 출처: 「{TITLE}」")
        self.assertEqual(a["prompt_label"], "다른 매체 기사(사람이 본문을 붙여 넣음)")
        cap = se.assemble_caption("본문", a["credit_line"], "front", ["태그"], se.ext_citation(a), always_cite=True)
        self.assertIn("사진=홍길동 기자\n📰 출처: 「가상의 회사 A", cap)

    def test_missing_photo_credit_no_credit_line(self):
        f = self.ext(photo_credit="")
        a = se.external_article(f, "s3://b/k.jpg", 1200)
        self.assertEqual(a["credit_line"], "")
        for kind in ("front", "cojuboo", "daily"):
            cap = se.assemble_caption("본문", a["credit_line"], kind, ["태그"], se.ext_citation(a), always_cite=True)
            self.assertNotIn("사진=", cap)
            self.assertIn("본문\n\n📰 출처: 테스트일보 「", cap)

    def test_link_kept_only_if_in_paste(self):
        f = self.ext(PASTE + "\nhttps://example.com/news/7\n", link="https://example.com/news/7")
        self.assertEqual(f["link"], "https://example.com/news/7")

    def test_paste_limits(self):
        with self.assertRaises(se.UserError):
            se.ext_paste({"paste": "  "})
        with self.assertRaises(se.UserError):
            se.ext_paste({"paste": "짧은 글"})
        with self.assertRaises(se.UserError):
            se.ext_paste({"paste": "가" * (se.EXT_PASTE_MAX + 1)})

    def test_request_size_with_max_paste(self):
        # 3만 자 + 줄인 사진이 Function URL 요청 6MB 안 — 비동기 이벤트(256KB)엔 붙여 넣은 글을 싣지 않는다
        req = json.dumps({"manual": {"paste": "가\"\n" * (se.EXT_PASTE_MAX // 3)}, "photo": "x" * se.EXT_PHOTO_MAX_B64,
                          "channel": "seoul_economic_daily", "prepare_id": PID})
        self.assertLess(len(req.encode("utf-8")), 6 * 1024 * 1024)


class PasteFlowTest(unittest.TestCase):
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

    def run_job(self, answers, channel="seoul_economic_daily"):
        r = se.prepare_start("", channel, False, PID, manual={"paste": PASTE}, photo=data_url())
        self.assertEqual(r["status"], "working")
        payload = self.lam.invoke.call_args.kwargs["Payload"]
        self.assertLess(len(payload), 1000)                                # 이벤트엔 pid만
        self.assertNotIn("paste", json.loads(payload))
        g = {"candidates": [{"title1": "가상의 회사 A", "title2": f"매출 1200억 원 {i}", "focus_x": 0.5} for i in range(4)],
             "caption": "가상의 회사 A가 매출 1200억 원을 넘겼습니다.", "hashtags": ["회사A"]}
        with mock.patch.object(se.bedrock, "converse", side_effect=[ai(a) for a in answers]) as conv, \
             mock.patch.object(se, "write_candidates", return_value=g), \
             mock.patch.object(se, "make_image", return_value=Image.new("RGB", (1080, 1350))):
            body = se.prepare_job(PID, "", channel, False, manual=True)
        self.assertEqual(conv.call_count, len(answers))                    # 기사 뽑기는 비동기 작업 안에서
        return body

    def test_paste_end_to_end(self):
        body = self.run_job([FAST])
        self.assertEqual(body["status"], "ready", body)
        self.assertEqual(body["article"]["outlet"], "테스트일보")
        cap = body["candidates"][0]["caption"]
        self.assertIn(f"사진=홍길동 기자\n📰 출처: 테스트일보 「{TITLE}」\n\n#회사A", cap)
        edited = cap.replace("넘겼습니다", "넘겼어요")                         # 캡션은 예전처럼 고쳐서 올릴 수 있음
        r = se.publish(PID, 1, caption=edited)
        self.assertEqual(r["caption"], edited)

    def test_paste_job_reports_missing_body(self):
        body = self.run_job([{**FAST, "body_segs": []}, {**SLOW, "content": []}])
        self.assertEqual(body["status"], "error")
        self.assertIn("본문", body["error"])

    def test_paste_router(self):
        ev = {"requestContext": {"http": {"method": "POST"}}, "rawPath": "/prepare", "headers": {"x-upload-key": "k"},
              "body": json.dumps({"manual": {"paste": PASTE}, "photo": data_url(), "channel": "co.ju.boo",
                                  "prepare_id": PID})}
        with mock.patch.object(se, "_upload_key", return_value="k"):
            r = se.http_router(ev)
        self.assertEqual(r["statusCode"], 202, r["body"])
        self.assertTrue(json.loads(self.s3.objs[f"{se.PREVIEW_PREFIX}/{PID}{se.EXT_SRC_SUFFIX}"])["paste"].startswith("테스트일보"))

    def test_paste_missing_photo_rejected_before_job(self):
        with self.assertRaises(se.UserError):
            se.prepare_start("", "seoul_economic", False, PID, manual={"paste": PASTE}, photo="")
        self.lam.invoke.assert_not_called()


if __name__ == "__main__":
    unittest.main()
