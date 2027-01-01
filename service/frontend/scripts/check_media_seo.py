"""운영용 빌드의 사이트맵과 첫 HTML 대조. python3 scripts/check_media_seo.py [포트]"""
import json
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ORIGIN = "http://127.0.0.1:" + str(int(sys.argv[1]) if len(sys.argv) > 1 else 3342)


def read(path):
    request = Request(ORIGIN + path, headers={"User-Agent": "Googlebot"})
    with urlopen(request, timeout=30) as response:
        return response.read()


class Document(HTMLParser):
    def __init__(self, canonical):
        super().__init__()
        self.tags = []
        self.schemas = []
        self.in_schema = False
        self.feed(read(urlsplit(canonical).path).decode())
        assert any(tag == "link" and a.get("rel") == "canonical" and a.get("href") == canonical
                   for tag, a in self.tags), canonical
        assert sum(tag == "h1" for tag, _ in self.tags) == 1, canonical

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag == "script":
            self.in_schema = attrs.get("type") == "application/ld+json"
        if tag == "meta" and attrs.get("name") == "robots":
            assert "noindex" not in attrs.get("content", "")

    def handle_data(self, data):
        if self.in_schema:
            self.schemas.append(json.loads(data))

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_schema = False


def check_video(entry):
    url = entry.findtext("{*}loc")
    doc = Document(url)
    src = entry.findtext(".//{*}content_loc")
    poster = entry.findtext(".//{*}thumbnail_loc")
    assert any(tag == "video" and a.get("src") == src and a.get("poster") == poster
               for tag, a in doc.tags), url
    assert any(obj.get("@type") == "VideoObject" and obj.get("contentUrl") == src
               and obj.get("thumbnailUrl") == poster for obj in doc.schemas), url
    print("영상 확인", url)


def main():
    index = ET.fromstring(read("/sitemap.xml"))
    checked = set()
    for sitemap in index:
        path = urlsplit(sitemap.findtext("{*}loc")).path
        entries = ET.fromstring(read(path))
        if path == "/timemachine/cards/sitemap.xml":
            card = next(e for e in entries if "/year/" not in e[0].text and e.find("{*}image") is not None)
            doc = Document(card[0].text)
            assert any(tag == "img" and a.get("src") == card.findtext(".//{*}image/{*}loc")
                       and a.get("alt") for tag, a in doc.tags)
            checked.add("card")
        elif "video" not in checked:
            for entry in entries:
                if "/watch/" in entry[0].text and "%" in entry[0].text and entry.find(".//{*}content_loc") is not None:
                    check_video(entry)
                    checked.add("video")
                    break
    assert checked == {"card", "video"}, checked
    print("카드 및 영상 검사 통과")


if __name__ == "__main__":
    main()
