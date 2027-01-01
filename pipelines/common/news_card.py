"""오프라인 카드 한 장. 입력은 취재원문 또는 편집자가 정리한 카드 문안이다."""
from __future__ import annotations

import argparse
import base64
import hashlib
import html
import json
import io
import re
import subprocess
import tempfile
from datetime import date
from pathlib import Path
from string import Template

from content_rules import overstates_appeal

ROOT = Path(__file__).resolve().parent
TEMPLATE = ROOT / "card" / "news.html"
FONT = ROOT.parent / "webtoon" / "assets" / "PretendardVariable.ttf"
WIDTH, HEIGHT = 1024, 1280


def _line(value: str) -> str:
    return " ".join((value or "").split())


def card_copy(article: dict) -> dict:
    """편집 문안, 자동 발행용 레터, 단독 원문 순으로 사용한다."""
    key = str(article.get("key") or "")
    if not re.fullmatch(r"[0-9]{1,16}", key):
        raise ValueError("원문 기사 번호 필요")
    day = date.fromisoformat(article.get("report_date") or article.get("date") or "")
    source = _line(article["content"])
    if not source:
        raise ValueError("원문 필요")
    if ("letter_raw" in article or "card_lines" in article) and not article.get("card_copy"):
        from card_brief import brief
        return dict(brief(article, article.get("letter_raw", "")), key=key, date=day.strftime("%Y. %m. %d"),
                    category=_line(article.get("top_category")) or "경제", accent="", figure="", label="")
    title = _line(article.get("title"))
    lead = re.split(r'(?<=[.!?。])\s+', source, maxsplit=1)[0]
    # card_copy는 편집 문안 전용. 외부 HTML, 스타일, 이미지 URL은 받지 않는다.
    editorial = article.get("card_copy") or {}

    def lines(key, fallback=""):
        return "\n".join(_line(line) for line in editorial.get(key, fallback).splitlines()).strip()

    fields = {
        "illustration": "ruling" if editorial.get("illustration") == "ruling" else "city",
        "title": _line(editorial.get("title", title)),
        "accent": _line(editorial.get("accent", "")),
        "summary": lines("summary", lead),
        "figure": _line(editorial.get("figure", "")),
        "label": lines("label"),
        "category": _line(article.get("top_category")) or "경제",
        "date": day.strftime("%Y. %m. %d"),
        "key": key,
    }
    if any(len(value) > 300 for value in fields.values()):
        raise ValueError("한 장 분량 초과")
    if not fields["title"] or not fields["summary"]:
        raise ValueError("제목과 요약 필요")
    if bool(fields["figure"]) != bool(fields["label"]):
        raise ValueError("강조 수치와 설명은 함께 지정")
    if fields["figure"] and fields["figure"] not in source:
        raise ValueError("원문에 없는 강조 수치")
    if overstates_appeal(caption(fields), source):
        raise ValueError("불복 절차에 대한 가능성 표현 필요")
    for k in ("title", "accent", "summary", "label", "figure"):
        for n in re.findall(r"[0-9][0-9,.]*[0-9]|[0-9]", fields[k]):
            if not re.search(r"(?<![0-9])" + re.escape(n) + r"(?![0-9])", title + " " + source):
                raise ValueError("원문에 없는 숫자")
    return fields


def caption(fields: dict) -> str:
    lines = [fields[k] for k in ("title", "accent", "figure", "label", "summary") if fields[k]]
    return " ".join(map(_line, lines + fields.get("details", [])))


def _check_layout(doc, scene=None) -> None:
    # WeasyPrint 67. 글자가 준비된 영역을 벗어나면 말줄임이나 자동 재생성 없이 편집으로 넘긴다.
    if len(doc.pages) != 1:
        raise ValueError("한 장 분량 초과")
    limits = {"title": (968, 385), "summary": (968, 1149), "category": (970, 130),
              "value": (470, 592), "label": (445, 705)}
    if scene:
        limits = {"category": (980, 86), "title": (980, 284), "summary": (980, 440),
                  "detail first": (980, 1030), "detail last": (980, 1203)}
    for box in doc.pages[0]._page_box.descendants():
        element = box.element
        if element is None or element.get("data-fit") is None:
            continue
        key = "title" if box.element_tag == "h1" else element.get("class")
        if key not in limits:
            continue
        right, bottom = limits[key]
        for part in box.descendants():
            if hasattr(part, "text") and (part.position_x + part.width > right + 2 or part.position_y + part.height > bottom):
                raise ValueError(f"카드 {key} 영역 초과. 문안을 편집하세요.")


def render_card(fields: dict, directory: Path) -> Path:
    """네트워크·API 키·발행 없이 한 번 캡처. 같은 문안·서식·폰트의 결과는 재사용한다."""
    from PIL import Image
    from weasyprint import HTML, default_url_fetcher

    def offline(url, *args, **kwargs):
        if not url.startswith("data:"):
            raise ValueError("외부 리소스 금지")
        return default_url_fetcher(url, *args, **kwargs)

    font = FONT.read_bytes()
    scene_name = fields.get("scene")
    template = (TEMPLATE.with_name("brief.html") if scene_name else TEMPLATE).read_bytes()
    artwork = "market.svg"
    if scene_name:
        from card_brief import SCENES, layout
        artwork = SCENES[scene_name][0]
    asset = (ROOT / "card" / artwork).read_bytes()
    # 편집자가 두 줄로 지정하지 않은 기사 제목과 긴 리드는 원문 전체가 들어갈 공간을 준다.
    # 최소 크기로도 넘치면 아래 영역 검사에서 보류한다. 서식 변경도 캐시 키에 포함한다.
    styles = []
    if not scene_name and not fields["accent"] and len(fields["title"]) > 18:
        styles.append("h1{font-size:66px;line-height:1.1}")
    if not scene_name and len(fields["summary"]) > 92:
        styles.append(".summary{font-size:37px;line-height:1.27}")
    if styles:
        template = template.replace(b"</style>", "".join(styles).encode() + b"</style>")
    revision = b"brief-2" if scene_name else b""
    digest = hashlib.sha256(revision + template + asset + font + json.dumps(fields, sort_keys=True).encode()).hexdigest()[:20]
    directory.mkdir(parents=True, exist_ok=True)
    output = directory / f"{fields['key']}-card-{digest}.png"
    if output.is_file():
        with Image.open(output) as im:
            if im.size != (WIDTH, HEIGHT) or im.format != "PNG":
                raise ValueError("카드 캐시 오류")
            im.verify()
        return output
    if scene_name:
        markup = layout(fields, template, font, asset)
    else:
        hidden = "city" if fields["illustration"] == "ruling" else "ruling"
        svg = asset.replace(f'id="{hidden}"'.encode(), b'display="none"')
        scene = subprocess.run(["rsvg-convert"], input=svg, capture_output=True, check=True, timeout=15).stdout

        def words(value):
            return re.sub(r"\S+", lambda m: '<span class="word">' + html.escape(m[0]) + '</span>', value)

        markup = Template(template.decode()).substitute(
            scene=base64.b64encode(scene).decode("ascii"),
            show_number="block" if fields["figure"] else "none",
            font=base64.b64encode(font).decode("ascii"),
            **{key: words(val) if key in ("title", "label", "summary") else html.escape(val)
               for key, val in fields.items()},
        )
    doc = HTML(string=markup, url_fetcher=offline).render()
    _check_layout(doc, scene_name)
    pdf = doc.write_pdf()
    png = subprocess.run(["pdftoppm", "-png", "-singlefile", "-r", "96", "-"],
                         input=pdf, capture_output=True, timeout=20, check=True).stdout
    with Image.open(io.BytesIO(png)) as im:
        if im.size != (WIDTH, HEIGHT) or im.format != "PNG":
            raise ValueError("렌더링 오류")
        im.verify()
    with tempfile.TemporaryDirectory(dir=directory) as scratch:
        staged = Path(scratch) / output.name
        staged.write_bytes(png)
        staged.replace(output)
    return output


def make_card(article: dict, directory: Path, upload, prefix: str):
    fields = card_copy(article)
    path = render_card(fields, directory)
    text = caption(fields)
    url = upload(path, f"media/{prefix}/cards/{path.name}")
    if not url:
        raise ValueError("카드 URL 누락")
    return {"core_question": _line(fields["title"] + " " + fields["accent"])}, [text], [{"url": url, "caption": text}]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("article", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--letter", type=Path, help="자동 발행과 같은 B형에 사용할 검수 레터")
    args = parser.parse_args()
    article = json.loads(args.article.read_text(encoding="utf-8"))
    if args.letter:
        article["letter_raw"] = args.letter.read_text(encoding="utf-8")
    fields = card_copy(article)
    result = render_card(fields, args.out)
    print(result)


if __name__ == "__main__":
    main()
