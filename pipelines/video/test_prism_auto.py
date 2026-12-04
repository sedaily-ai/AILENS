import sys
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import prism_auto as P  # noqa: E402


def _item(*, key="100", date="2026-12-03", reg="20261203100000", subtitle="", content="본문", url=None):
    url = url or f"https://www.sedaily.com/article/{key}"
    return ET.fromstring(
        f"""<item>
        <key>{key}</key><nsid>n{key}</nsid><title>기사 {key}</title>
        <subTitle>{subtitle}</subTitle><date>{date}</date><time>10:00:00</time>
        <modDate>{date}</modDate><regDate>{reg}</regDate><author>기자</author>
        <url href="{url}"/><content><![CDATA[{content}]]></content>
        </item>"""
    )


def test_newsview_link_is_collected_but_output_url_is_article():
    prism = _item(
        subtitle="■AI 프리즘 [캠퍼스 뉴스]",
        content='<a href="https://www.sedaily.com/newsview/123">1. 취업 기사</a>',
    )
    found = P.find_prism_items([prism], target_date="2026-12-03")
    assert found[0]["links"][0]["key"] == "123"

    article = _item(key="123", url="https://www.sedaily.com/newsview/123")
    block = P._article_block(article)
    assert "URL: https://www.sedaily.com/article/123" in block
    assert "/newsview/" not in block


def test_signal_host_is_preserved_with_article_path():
    article = _item(key="456", url="https://signal.sedaily.com/newsview/456")
    assert "URL: https://signal.sedaily.com/article/456" in P._article_block(article)


def test_modified_old_prism_item_is_excluded_by_registration_date():
    old = _item(
        date="2026-12-03",
        reg="20261101100000",
        subtitle="■AI 프리즘 [캠퍼스 뉴스]",
        content='<a href="https://www.sedaily.com/article/123">기사</a>',
    )
    assert P.find_prism_items([old], target_date="2026-12-03") == []


def test_old_linked_article_is_marked_missing_even_if_modified_today():
    prism = {"links": [{"key": "123", "num": 1, "section": ""}]}
    old = _item(key="123", date="2026-12-03", reg="20261001100000")
    text, missing = P.build_txt(prism, {"123": old}, allowed_dates={"2026-12-03", "2026-12-02"})
    assert missing == ["123"]
    assert "기사 123" not in text


def test_article_block_uses_original_registration_date():
    article = _item(key="123", date="2026-12-03", reg="20261102123456")
    block = P._article_block(article)
    assert "날짜: 2026-11-02 12:34:56" in block
