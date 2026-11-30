"""유튜브 설명글 SEO 템플릿 — 한글 출처 제거와 재시도(2026-11-30)."""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent / "common")]
import seo_description as sd  # noqa: E402

DESC = """Summary sentence. (Nov 30, 2026 episode)

Key points:
- One fact.

Source articles (Seoul Economic Daily, Nov 29, 2026):
Subsidiary IPOs Stall as Exit Routes Close: https://www.sedaily.com/article/1?ref=sedailyEng
中 데이터센터에 ‘블랙웰 서버’ 버젓이: https://www.sedaily.com/article/2?ref=sedailyEng
알짜 자회사마저 매각 내몰려

About AI PRISM:
text"""


def test_korean_source_lines_are_dropped():
    out = sd.drop_korean_sources(DESC, [])
    assert "Subsidiary IPOs Stall" in out
    assert not sd._HANGUL.search(out)
    assert "About AI PRISM" in out and "Key points" in out


def test_empty_source_block_falls_back_to_english_titles():
    only_ko = DESC.replace("Subsidiary IPOs Stall as Exit Routes Close: https://www.sedaily.com/article/1?ref=sedailyEng\n", "")
    out = sd.drop_korean_sources(only_ko, ["Blackwell Servers Found in China — Seoul Economic Daily, November 29, 2026"])
    assert "Blackwell Servers Found in China" in out and not sd._HANGUL.search(out)


def test_build_retries_once_with_problems():
    script = "Foreign investors pulled 16.1 trillion won.\n\nBlock D\nSources:\n- Foreign Selling Hits Chips — Seoul Economic Daily, November 29, 2026\n"
    article = "제목: 외국인 매도\nURL: https://www.sedaily.com/article/1?ref=sedailyEng\n\n본문 16.1조 원"
    good = ("Foreign selling hit chips. (Nov 30, 2026 episode)\n\nKey points:\n- 16.1 trillion won sold.\n\n"
            "Source articles (Seoul Economic Daily, Nov 29, 2026):\nForeign Selling Hits Chips\n\n"
            f"{sd._ABOUT}:\ntext\n\nMore Korean business news: https://en.sedaily.com\n\n#A #B #C #D #E")
    answers = iter([good.replace("16.1 trillion", "73 trillion"), good])
    seen = []

    def call(system, user):
        seen.append(user)
        return next(answers)

    desc, problems = sd.build(call, shorts=False, title="t", date_label="Nov 30, 2026", script_text=script, article_text=article)
    assert problems == [] and "16.1 trillion" in desc
    assert len(seen) == 2 and "previous description had these problems" in seen[1]
