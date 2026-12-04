"""@seoul_economic_daily(경제용) 채널(12/4) — 사이트 직접 올리기만. 카드·캡션·프롬프트·기록 키. AWS·AI 호출 없음.

    python -m pytest pipelines/instagram_seoul_economic/test_daily.py
"""
import hashlib
import importlib.util
import os
import unittest
from pathlib import Path
from unittest import mock

from PIL import Image

os.environ.setdefault("MODEL_ID", "test-model")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
_spec = importlib.util.spec_from_file_location("se_daily", HERE / "lambda_function.py")
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)
se.FONT = ROOT / "apps" / "mobile" / "assets" / "fonts" / "Pretendard-ExtraBold.otf"
se.HANJA_FONT = ROOT / "pipelines" / "_fonts" / "NotoSansCJKkr-Black-hanja.otf"


def _photo():
    im = Image.new("RGB", (1600, 1100), (120, 140, 160))
    for x in range(0, 1600, 40):
        im.paste((200, 90, 60), (x, 0, x + 10, 1100))
    return im


class DailyChannel(unittest.TestCase):
    def test_channel_registered(self):
        ch = se.CHANNELS["seoul_economic_daily"]
        self.assertEqual(ch, {"ig": "17841465105603989", "manual": "_daily_manual", "sub": "daily"})
        self.assertEqual(se.STATE_KINDS["_daily_manual"], ("seoul_economic_daily", "직접"))
        self.assertEqual(se.account_of_key("2026-12-04_daily_manual"), "seoul_economic_daily")
        self.assertEqual(se.account_of_key("2026-12-04_awm_manual"), "awsomemoney_official")   # 다른 채널은 그대로
        self.assertEqual(se.account_of_key("2026-12-04"), "seoul_economic")

    def test_no_auto_post(self):
        with self.assertRaises(KeyError):                      # 자동 게시 kind 없음(사이트 직접 올리기만)
            se.auto_post({"kind": "daily", "date": "2026-12-04", "dry_run": True})

    def test_manual_article_kind_daily(self):
        art = {"id": "A1", "title": "t", "photo_url": "u", "categories": ["연예,방송"]}
        with mock.patch.object(se, "article_key", return_value="1"), \
             mock.patch.object(se, "find_in_xml", return_value=art), \
             mock.patch.object(se, "load_state", return_value={}):
            ch, _a, _s, is_coj, kind = se._manual_article("https://www.sedaily.com/article/1", "seoul_economic_daily", False)
        self.assertEqual(kind, "daily")
        self.assertFalse(is_coj)
        self.assertEqual(ch["ig"], se.DAILY_IG_ID)

    def test_dup_across_channels(self):
        state = {"2026-12-04_daily_manual": [{"id": "A1", "link": "l"}]}
        with self.assertRaises(se.UserError):
            se._check_dup(state, "A1", "seoul_economic", False)      # 경제용에 올린 기사는 다른 채널에서 막힘
        with self.assertRaises(se.UserError):
            se._check_dup({"2026-12-04_awm": [{"id": "B1"}]}, "B1", "seoul_economic_daily", False)

    def test_prompts(self):
        for p in (se.DAILY_PROMPT, se.DAILY_PICK_TITLE_PROMPT + se.DAILY_PICK_CAPTION_PROMPT):
            self.assertIn(se.DAILY_TITLE_RULES, p)
            self.assertIn(se.DAILY_CAPTION_RULES, p)
            self.assertNotIn(se._TITLE_RULES, p)                    # 서울경제 제목 규칙(ㄷㄷ 금지 등)은 빠짐
            self.assertIn("@seoul_economic_daily", p)
        self.assertEqual(se.DAILY_PROMPT.count("%s"), se.PROMPT.count("%s"))
        self.assertTrue(se.DAILY_PICK_TITLE_PROMPT % ("a", "b", "c", "d", "e"))
        self.assertTrue(se.DAILY_PICK_CAPTION_PROMPT % ("a", "b", "c", "d"))
        for p in (se.PICK_TITLE_PROMPT, se.PICK_CAPTION_PROMPT):
            self.assertNotIn("@seoul_economic_daily", p)            # 다른 채널 프롬프트는 그대로

    def test_caption_daily(self):
        cap = se.assemble_caption("본문입니다.", "사진=연합뉴스", "daily", ["코스피", "#증시"], "📰 출처 줄")
        self.assertEqual(cap, "본문입니다.\n\n사진=연합뉴스\n\n#코스피 #증시")   # 기존 경제용처럼 출처 줄 없음
        with mock.patch.object(se, "DAILY_CITATION", True):
            cap = se.assemble_caption("본문입니다.", "사진=연합뉴스", "daily", ["코스피"], "📰 출처 줄")
        self.assertEqual(cap, "본문입니다.\n\n사진=연합뉴스\n📰 출처 줄\n\n#코스피")
        self.assertEqual(se.assemble_caption("본문", "", "daily", ["a"]), "본문\n\n#a")

    def test_caption_other_channels_unchanged(self):
        cap = se.assemble_caption("본문입니다.", "사진=연합뉴스", "front", ["코스피"], "📰 출처 줄")
        self.assertEqual(cap, "본문입니다.\n\n사진=연합뉴스\n📰 출처 줄\n\n#코스피")
        self.assertEqual(se.assemble_caption("본문", "", "awm", ["a"]), "본문\n\n원문: 서울경제신문\n\n#a")

    def test_card_style(self):
        self.assertEqual(se.card_style("daily"), "daily")
        for k in ("front", "ent", "cojuboo", "awm", ""):
            self.assertEqual(se.card_style(k), "seoul")

    def test_daily_card(self):
        im = se.make_image(_photo(), "코스피는 올랐는데", "개미는 하락 베팅", 0.5, "2026-12-04", "daily")
        self.assertEqual(im.size, (1080, 1350))
        r, g, b = im.getpixel((993, 90))[:3]                            # 오른쪽 위 S 아이콘(파랑)
        self.assertTrue(b > r + 40, (r, g, b))
        self.assertEqual(im.getpixel((540, 1320))[:3], (0, 0, 0))       # 아래 로고 자리 없음 — 검정 바탕
        with self.assertRaises(RuntimeError):                          # 글꼴 검사 그대로
            se.make_image(_photo(), "주가 \U0001F600", "급등", 0.5, "2026-12-04", "daily")

    def test_seoul_card_unchanged_by_default(self):
        a = se.make_image(_photo(), "현대차 울산 공장", "전기차 생산 시작", 0.5, "2026-12-04")
        b = se.make_image(_photo(), "현대차 울산 공장", "전기차 생산 시작", 0.5, "2026-12-04", "seoul")
        self.assertEqual(hashlib.md5(a.tobytes()).hexdigest(), hashlib.md5(b.tobytes()).hexdigest())
        d = se.make_image(_photo(), "현대차 울산 공장", "전기차 생산 시작", 0.5, "2026-12-04", "daily")
        self.assertNotEqual(a.tobytes(), d.tobytes())


if __name__ == "__main__":
    unittest.main()
