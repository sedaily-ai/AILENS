"""admin_posts_repo / cms_posts_repo / cms_posts_shaping 의 순수 함수 특성화 테스트(2026-10-12 리팩토링 전 동작 고정)."""
import sys
from pathlib import Path
from unittest.mock import MagicMock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.modules.setdefault("db", MagicMock())  # 임포트 시 DB 풀을 만들지 않게 한다

import admin_posts_repo as admin_repo  # noqa: E402
import cms_posts_repo as cms_repo  # noqa: E402
import cms_posts_shaping as shaping  # noqa: E402


def test_slugify_strips_symbols_and_prefixes_date():
    assert admin_repo.slugify("2026-10-12", "[단독]MZ 성지 ‘힙성수’의 민낯…임금체불 신고 136% 급증") == "2026-10-12-단독-MZ-성지-힙성수-의-민낯-임금체불-신고-136-급증"


def test_slugify_empty_headline_is_date_only():
    assert admin_repo.slugify("2026-10-12", "") == "2026-10-12"
    assert admin_repo.slugify("2026-10-12", None) == "2026-10-12"


def test_slugify_caps_length_at_80():
    assert len(admin_repo.slugify("2026-10-12", "가" * 200)) == 80


def _post():
    return {"slug": "s1", "headline": "H", "subtitle": "S", "published_at": "x", "cover_image_url": None,
            "body_inline": {"body": ["a", "", "b"], "images": [{"url": "u1"}, {"url": None}, None]}}


def test_body_paragraphs_drops_empty():
    assert shaping._body_paragraphs(_post()) == ["a", "b"]


def test_shape_paper_blocks_and_content():
    out = shaping.shape_paper(_post())
    assert out["news_id"] == "s1" and out["title"] == "H" and out["sub_title"] == "S"
    assert out["content"] == "a\n\nb"
    assert out["content_blocks"] == [{"type": "text", "text_ko": "a"}, {"type": "text", "text_ko": "b"}, {"type": "image", "url": "u1"}]
    assert out["is_cms"] is True and out["is_top"] is False


def test_shape_letter_has_contract_keys():
    keys = set(shaping.shape_letter({"slug": "s", "body_inline": {}}).keys())
    assert {"id", "editor_id", "headline", "body", "key_points", "category", "subcategory", "is_cms"} <= keys


def test_lens_extra_by_label_skips_unlabeled():
    extra = {"body_inline": {"lenses": [{"label": "레터", "x": 1}, {"label": None}, {"label": "영상"}]}}
    assert cms_repo._lens_extra_by_label(extra) == {"레터": {"label": "레터", "x": 1}, "영상": {"label": "영상"}}
    assert cms_repo._lens_extra_by_label(None) == {}


def test_apply_admin_extra_merges_common_meta():
    p = {"body_inline": {}}
    cms_repo._apply_admin_extra(p, {"body_inline": {"category": "금융", "subcategory": "은행"}, "display_order": 3, "editor_id": "e"})
    assert p["body_inline"]["category"] == "금융" and p["body_inline"]["subcategory"] == "은행"
    assert p["display_order"] == 3 and p["editor_id"] == "e"


def test_apply_admin_extra_none_fills_nulls():
    p = {"body_inline": {}}
    cms_repo._apply_admin_extra(p, None)
    assert p["body_inline"] == {"category": None, "subcategory": None, "paper_section": None, "photo_image_url": None}
    assert p["display_order"] is None and p["editor_id"] is None


def test_lens_caption_flags_survive_normalized_read_and_public_response():
    images = [{"url": "new", "caption": "그림 아래 설명"}, {"url": "old", "caption": "옛 이미지"}]
    extra = {"body_inline": {"lenses": [{"label": "웹툰", "images": [
        {"url": "old"}, {"url": "new", "text_caption": True}, {"url": "removed", "text_caption": True},
    ]}]}}
    cur = MagicMock()
    cur.fetchall.return_value = [{"format": "webtoon", "images_json": images, "media_url": None}]
    items = cms_repo._fetch_lens_items(cur, 1, extra)
    assert items[0]["images"][0]["text_caption"] is True
    assert "text_caption" not in items[0]["images"][1]
    result = shaping.shape_lens({"slug": "s", "body_inline": {"lenses": items}})
    assert result["lenses"][0]["images"] == items[0]["images"]


def test_standalone_caption_flags_match_url_and_preserve_old_images():
    post = {"body_inline": {"images": [{"url": "new"}, {"url": "old"}]}}
    cms_repo._apply_admin_extra(post, {"body_inline": {"images": [{"url": "new", "text_caption": True}]}})
    assert post["body_inline"]["images"] == [{"url": "new", "text_caption": True}, {"url": "old"}]


def test_article_cards_only_fetch_published_link_fields(monkeypatch):
    from datetime import datetime, timezone
    cursor = MagicMock()
    cursor.return_value.__enter__.return_value.fetchall.return_value = [
        {"id": "article", "headline": "제목", "context": None,
         "published_at": datetime(2026, 12, 22, 16, tzinfo=timezone.utc)},
    ]
    monkeypatch.setattr(cms_repo, "get_cursor", cursor)
    card, = cms_repo.list_lens_cards()
    sql, = cursor.return_value.__enter__.return_value.execute.call_args.args
    assert "status = 'published' AND deleted_at IS NULL" in sql
    assert "LIMIT 1000" in sql and "renditions" not in sql and "SELECT *" not in sql
    assert card["date"] == "2026-12-23" and card["context"] == ""


def test_visuals_only_on_matching_letter_detail():
    post = _post()
    paragraph = "참여율은 서울은 25%, 부산은 5%입니다."
    visual = {"kind": "bars", "anchor": paragraph, "items": ["서울은 25%", "부산은 5%"]}
    letter = {"label": "레터", "paragraphs": [paragraph], "visuals": [{**visual, "ignored": True}, None]}
    post["body_inline"]["lenses"] = [letter, {**letter, "label": "영상"}]
    detail = shaping.shape_lens(post)["lenses"]
    assert detail[0]["visuals"] == [visual] and "visuals" not in detail[1]
    assert "visuals" not in shaping.shape_lens_summary(post)["lenses"][0]
    letter["paragraphs"] = ["정정 문단"]
    assert "visuals" not in shaping.shape_lens(post)["lenses"][0]


def test_inline_focus_is_detail_only_and_dropped_on_edit():
    post = _post()
    anchor = "전체 생산능력의 70%를 장기계약으로 채울 계획입니다."
    focus = {"anchor": anchor, "text": "전체 생산능력의 70%"}
    item = {"label": "레터", "paragraphs": [anchor], "inline_focus": focus}
    post["body_inline"]["lenses"] = [item]
    assert shaping.shape_lens(post)["lenses"][0]["inline_focus"] == focus
    assert "inline_focus" not in shaping.shape_lens_summary(post)["lenses"][0]
    item["paragraphs"] = ["수정된 문단"]
    assert "inline_focus" not in shaping.shape_lens(post)["lenses"][0]


def test_visual_subject_must_appear_in_anchor():
    post = _post()
    items = ["15일 89억 원", "16일 87억 원", "17일 80억 원"]
    anchor = "예탁금은 " + ", ".join(items)
    figure = {"kind": "timeline", "subject": "예탁금", "anchor": anchor, "items": items}
    post["body_inline"]["lenses"] = [{"label": "레터", "paragraphs": [anchor], "visuals": [figure]}]
    assert shaping.shape_lens(post)["lenses"][0]["visuals"] == [figure]
    figure["subject"] = "거래액"
    assert "subject" not in shaping.shape_lens(post)["lenses"][0]["visuals"][0]


def test_letter_embedded_visuals_require_the_unchanged_paragraph():
    for kind, items in (("topics", ["일자리", "주거", "금융"]), ("quote", ["올해부터 지원을 시작합니다"]), ("context", ["성장률은 3.9%"])):
        anchor = "정부는 “" + "·".join(items) + "”라고 밝혔습니다."
        fields = {"visuals": [dict(kind=kind, items=items, anchor=anchor)]}
        assert shaping._letter_visuals(dict(label="레터", paragraphs=[anchor], **fields)) == fields
        assert not shaping._letter_visuals(dict(label="레터", paragraphs=[anchor + " 정정"], **fields))


def test_letter_visuals_survive_public_rendition_lookup():
    paragraph = "일자리·금융·주거 등 세 분야입니다."
    cur = MagicMock()
    row = {"format": "letter", "body_json": [paragraph], "media_url": None}
    cur.fetchall.return_value = [row]
    post = _post()
    for key, value in (("visuals", [{"kind": "topics", "anchor": paragraph, "items": ["일자리", "금융", "주거"]}]),
                       ("inline_focus", {"anchor": paragraph, "text": "세 분야"})):
        extra = {"body_inline": {"lenses": [{"label": "레터", key: value}]}}
        for text in (paragraph, "정정 본문"):
            row["body_json"] = [text]
            post["body_inline"]["lenses"] = cms_repo._fetch_lens_items(cur, 1, extra)
            letter = shaping.shape_lens(post)["lenses"][0]
            assert letter.get(key) == (value if text == paragraph else None)
            assert key not in shaping.shape_lens_summary(post)["lenses"][0]


def test_panels_expire_when_any_evidence_paragraph_changes():
    import hashlib
    import json
    body = ["칩 배치", "◾ 방식", "가장자리"]
    panel = dict(kind="wafer", anchor=body[0], title="비교", rows=[], slot="intro")
    digest = hashlib.sha256(json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()
    extra = {"body_inline": {"lenses": [dict(label="레터", panels=[panel], panel_digest=digest)]}}
    for paragraphs in (body, body[:2] + ["정정"]):
        cur = MagicMock()
        cur.fetchall.return_value = [dict(format="letter", body_json=paragraphs, media_url=None)]
        items = cms_repo._fetch_lens_items(cur, 1, extra)
        post = dict(slug="a", body_inline={"lenses": items})
        item = shaping.shape_lens(post)["lenses"][0]
        assert item.get("panels") == ([panel] if paragraphs == body else None)
        assert "panel_digest" not in item


def test_source_reporter_comes_from_collected_article_only():
    # 원문 기자 이름은 수집 기사(articles)에서 찾은 값만 싣는다. 없으면 응답에도 넣지 않는다.
    cur = MagicMock()
    cur.fetchone.return_value = {"reporter_name": " 홍길동 "}
    assert cms_repo._source_reporter(cur, "https://www.sedaily.com/article/20123456?ref=x") == "홍길동"
    assert cur.execute.call_args.args[1] == ("20123456",)
    for row in (None, {"reporter_name": None}, {"reporter_name": " "}):
        cur.fetchone.return_value = row
        assert cms_repo._source_reporter(cur, "https://www.sedaily.com/article/20123456") is None
    cur.reset_mock()
    assert cms_repo._source_reporter(cur, None) is None
    cur.execute.assert_not_called()
