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


SITEMAP = """<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
<url><loc>https://en.sedaily.com/business/2026/11/29/korean-startup-wins-trip-com-golf-booking-deal</loc>
<news:news><news:title>Korean Startup Wins Trip.com Golf Booking Deal</news:title></news:news></url>
<url><loc>https://en.sedaily.com/finance/2026/11/29/dual-listing-curbs-stall-subsidiary-ipos</loc>
<news:news><news:title>Dual-Listing Curbs Stall Subsidiary IPOs, Squeezing Conglomerates</news:title></news:news></url>
</urlset>"""


def _fake_get(url):
    if url.endswith("news-sitemap.xml"):
        return SITEMAP
    ko = "20120232" if "trip-com" in url else "20120570"
    return f'<link rel="alternate" hrefLang="ko" href="https://www.sedaily.com/article/{ko}"/>'


def test_english_site_match_requires_same_korean_article_number():
    import en_links
    titles = ["Trip.com Golf Booking Business Taken by Korean Startup — Seoul Economic Daily, November 29, 2026",
              "Subsidiary IPOs Stall as Exit Routes Close for Financial Investors — Seoul Economic Daily, November 29, 2026"]
    found = en_links.find(titles, {"20120232", "20120295"}, get=_fake_get)
    # 둘째는 비슷한 제목이지만 한국어 번호(20120570)가 입력 기사가 아니라 버린다
    assert [f["key"] for f in found] == ["20120232"]
    assert found[0]["url"].startswith("https://en.sedaily.com/business/")
    assert found[0]["title"] == "Korean Startup Wins Trip.com Golf Booking Deal"


def test_english_site_lookup_failure_returns_empty():
    import en_links

    def boom(url):
        raise OSError("down")
    assert en_links.find(["x"], {"1"}, get=boom) == []


def test_replace_sources_uses_english_site_links():
    en = [{"script_title": "Trip.com Golf Booking Business Taken by Korean Startup — Seoul Economic Daily, November 29, 2026",
           "title": "Korean Startup Wins Trip.com Golf Booking Deal",
           "url": "https://en.sedaily.com/business/2026/11/29/korean-startup-wins-trip-com-golf-booking-deal", "key": "20120232"}]
    titles = [en[0]["script_title"], "Subsidiary IPOs Stall — Seoul Economic Daily, November 29, 2026"]
    out = sd.replace_sources(DESC, en, titles)
    assert "Korean Startup Wins Trip.com Golf Booking Deal: https://en.sedaily.com/business/" in out
    assert "Subsidiary IPOs Stall\n" in out
    assert "www.sedaily.com/article" not in out
    assert "About AI PRISM" in out
    assert sd.replace_sources(DESC, [], titles) == DESC  # 확정된 기사가 없으면 그대로


def test_add_links_goes_under_summary_and_skips_hashtag_line():
    desc = "Summary sentence. (Nov 30, 2026 episode)\n\nKey facts:\n- One.\n\nMore Korean business news: https://en.sedaily.com"
    out = sd.add_links(desc, ["▶ Founders playlist: https://www.youtube.com/playlist?list=PL1",
                              "▶ Seoul Economic Daily English: https://en.sedaily.com"])
    first = out.split("\n\n")[0].splitlines()
    assert first[0].startswith("Summary") and first[1].startswith("▶ Founders playlist") and first[2].startswith("▶ Seoul Economic Daily English")
    shorts = sd.add_links("#Shorts\n\nSummary.\n\nKey facts:\n- One.", ["▶ Full episode: https://www.youtube.com/watch?v=abc"])
    assert shorts.split("\n\n")[0] == "#Shorts" and "▶ Full episode" in shorts.split("\n\n")[1]
    assert sd.add_links(out, ["▶ Founders playlist: https://www.youtube.com/playlist?list=PL1"]) == out  # 두 번 넣지 않음
    assert sd.add_links(desc, []) == desc


def test_key_facts_heading_accepted_and_old_name_too():
    for head in ("Key facts", "Key points"):
        text = (f"Summary.\n\n{head}:\n- A 1 billion won deal.\n\nSource articles (Seoul Economic Daily, Nov 29, 2026):\nX\n\n"
                f"{sd._ABOUT}:\nt\n\nMore Korean business news: https://en.sedaily.com\n\n#A #B #C #D #E")
        assert sd._check(text, "1 billion won", "", set()) == []


def test_title_seo_checks_numbers_and_falls_back():
    import title_seo
    script = "Hanwha raised 680 billion won in 2022."
    good = lambda s, u: "Hanwha Solutions' 680 Billion Won IPO Promise Collapses"  # noqa: E731
    assert title_seo.build(good, title="Old | November 30 2026", script_text=script) == "Hanwha Solutions' 680 Billion Won IPO Promise Collapses"
    bad_num = lambda s, u: "Hanwha's 900 Billion Won IPO Promise"  # noqa: E731
    assert title_seo.build(bad_num, title="Old", script_text=script) == "Old"
    korean = lambda s, u: "한화 IPO 약속"  # noqa: E731
    assert title_seo.build(korean, title="Old", script_text=script) == "Old"

    def boom(s, u):
        raise RuntimeError("x")
    assert title_seo.build(boom, title="Old", script_text=script) == "Old"
    too_long = lambda s, u: "A" * 80  # noqa: E731
    assert title_seo.build(too_long, title="Old", script_text=script) == "Old"
    assert title_seo.build(too_long, title="Old", script_text=script, shorts=True) == "Old"
