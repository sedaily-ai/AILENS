"""카드 후보 만들기 — 제목 후보·캡션 AI 호출 나누기(12/4) 단위 테스트. AWS·AI 호출 없음.

    python -m pytest pipelines/instagram_seoul_economic/test_split.py
"""
import importlib.util
import io
import json
import os
import threading
import unittest
from pathlib import Path
from unittest import mock

from PIL import Image

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se_split", Path(__file__).with_name("lambda_function.py"))
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)

ART = {"id": "X", "key": "20121121", "title": "가상 회사 A, 매출 1200억 원", "sub_title": "",
       "content": "가상 회사 A가 1일 매출 1200억 원을 기록했다고 밝혔다.",
       "photo_caption": "가상 회사 A 본사. 연합뉴스", "pub_date": "2026-12-01", "at": "2026-12-01 10:20:00", "authors": [],
       "photo_url": "https://w/a_P1.jpg", "photo_w": 1200,
       "photos": [{"url": "https://w/a_P1.jpg", "w": 1200, "caption": "가상 회사 A 본사. 연합뉴스"}]}

TITLES = {"candidates": [{"title1": f"가상 회사 A{s}", "title2": "매출 1200억 원", "focus_x": 0.5} for s in ("", "의 실적", " 매출", " 기록")]}
CAPTION = {"caption": "가상 회사 A가 매출 1200억 원을 기록했습니다.", "hashtags": ["회사A"]}


def _jpeg():
    b = io.BytesIO()
    Image.new("RGB", (1200, 900), (90, 90, 90)).save(b, "JPEG")
    return b.getvalue()


def _resp(obj):
    return {"output": {"message": {"content": [{"text": json.dumps(obj, ensure_ascii=False)}]}}, "stopReason": "end_turn"}


class Split(unittest.TestCase):
    def test_two_calls_run_together_and_merge(self):
        gate = threading.Barrier(2, timeout=5)                     # 두 호출이 동시에 떠 있어야 통과
        prompts = []

        def converse(**kw):
            content = kw["messages"][0]["content"]
            prompts.append(content)
            gate.wait()
            return _resp(TITLES if any("image" in c for c in content) else CAPTION)

        photos = [{**ART["photos"][0], "img": Image.new("RGB", (1200, 900))}]
        with mock.patch.object(se.bedrock, "converse", side_effect=converse):
            g = se.write_candidates(ART, photos, "front")
        self.assertEqual(g["candidates"], TITLES["candidates"])
        self.assertEqual(g["caption"], CAPTION["caption"])
        self.assertEqual(g["hashtags"], ["회사A"])
        texts = [c[-1]["text"] for c in prompts]
        title_p = next(t for t in texts if "후보 4개" in t)
        cap_p = next(t for t in texts if t is not title_p)
        self.assertIn("[사진 배정]", title_p)
        self.assertNotIn("[캡션]", title_p)
        self.assertIn("[캡션]", cap_p)
        self.assertNotIn("[이미지 제목] 사진 아래", cap_p)
        self.assertEqual(sum(1 for c in prompts if any("image" in x for x in c)), 1)   # 사진은 제목 호출에만

    def _prepare(self, first, second):
        with mock.patch.object(se, "usable_photos", return_value=ART["photos"]), \
             mock.patch.object(se, "_try_bytes", return_value=_jpeg()), \
             mock.patch.object(se, "write_candidates", side_effect=[first, second]) as wc, \
             mock.patch.object(se, "make_image", return_value=Image.new("RGB", (1080, 1350))):
            r = se.prepare_cards(ART, "front", "2026-12-01")
        return r, wc

    def test_retry_only_caption(self):
        bad = {**TITLES, "caption": "가상 회사 A가 매출 9999억 원을 기록했습니다.", "hashtags": []}
        r, wc = self._prepare(bad, CAPTION)
        kw = wc.call_args_list[1].kwargs
        self.assertEqual((kw["titles"], kw["caption"]), (False, True))
        self.assertIn("9999억", kw["caption_note"])
        self.assertEqual(r["warnings"], [])
        self.assertTrue(r["candidates"][0]["caption"].startswith(CAPTION["caption"]))
        self.assertEqual(len(r["candidates"]), 3)

    def test_retry_only_titles(self):
        few = {"candidates": TITLES["candidates"][:1], **CAPTION}
        r, wc = self._prepare(few, TITLES)
        kw = wc.call_args_list[1].kwargs
        self.assertEqual((kw["titles"], kw["caption"]), (True, False))
        self.assertEqual(len(r["candidates"]), 3)
        self.assertTrue(r["candidates"][0]["caption"].startswith(CAPTION["caption"]))


if __name__ == "__main__":
    unittest.main()
