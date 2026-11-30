"""영문사이트(en.sedaily.com) 기사 주소 찾기 (2026-11-30).

daily-xml에는 영문판 주소가 없다(url·mobileUrl이 비어 있고 기사 번호 key만 있다). 영문판 기사 페이지에는 한국어 원문 번호가
`<link hrefLang="ko" href=".../article/<번호>">`로 들어 있으니, 이것으로 한국어 번호 → 영문 주소를 확정한다.

흐름: news-sitemap.xml(최근 며칠, 영문 제목 포함)에서 대본의 영어 출처 제목과 겹치는 후보를 고르고,
후보 페이지의 한국어 번호가 이번 편 입력 기사 번호와 같을 때만 쓴다. 번호가 다르면(비슷한 다른 기사) 버린다.
네트워크가 실패하면 빈 결과 — 설명글은 링크 없이 나간다.
"""
from __future__ import annotations

import re
import urllib.request
from typing import Callable
from xml.etree import ElementTree as ET

NEWS_SITEMAP = "https://en.sedaily.com/news-sitemap.xml"
_NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9", "n": "http://www.google.com/schemas/sitemap-news/0.9"}
_STOP = {"the", "and", "of", "in", "to", "for", "on", "at", "by", "with", "as", "from", "korea", "korean", "seoul"}
_KO_LINK = re.compile(r'hrefLang="ko" href="https?://[^"]*/article/(\d+)')


def _get(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(req, timeout=20).read().decode("utf-8", "replace")


def _tokens(title: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9.]+", title.lower()) if w not in _STOP and len(w) > 1}


def sitemap_index(get: Callable[[str], str] = _get) -> list[tuple[str, str]]:
    """[(영문 기사 주소, 영문 제목)] — news-sitemap.xml."""
    root = ET.fromstring(get(NEWS_SITEMAP))
    return [(u.findtext("s:loc", namespaces=_NS) or "", u.findtext("n:news/n:title", namespaces=_NS) or "")
            for u in root.findall("s:url", _NS)]


def find(english_titles: list[str], article_keys: set[str], get: Callable[[str], str] = _get) -> list[dict]:
    """대본의 영어 출처 제목마다 영문사이트 기사를 찾아 [{"script_title","title","url","key"}].
    article_keys = 이번 편 입력 기사의 한국어 번호. 확정(번호 일치)된 것만 돌려준다. 실패하면 []."""
    try:
        index = sitemap_index(get)
    except Exception as e:  # noqa: BLE001
        print(f"[en-links] 영문 기사 목록을 못 읽음 — 링크 없이 진행: {type(e).__name__}")
        return []
    found, used = [], set()
    for st in english_titles:
        want = _tokens(re.sub(r"\s+[—-]\s+Seoul Economic Daily.*$", "", st))
        ranked = sorted(((len(want & _tokens(t)), u, t) for u, t in index if u not in used), reverse=True)[:3]
        for score, url, title in ranked:
            if score < 2:
                break
            try:
                m = _KO_LINK.search(get(url))
            except Exception:  # noqa: BLE001
                continue
            if m and m.group(1) in article_keys:
                found.append({"script_title": st, "title": title, "url": url, "key": m.group(1)})
                used.add(url)
                break
    return found
