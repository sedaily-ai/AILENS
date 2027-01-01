"""원문 한 건과 로컬 캐시만 검증. 렌더링, 모델, 업로드는 실행하지 않는다."""
import json
from pathlib import Path
from unittest.mock import Mock

import pytest

import news_card as card

SAMPLE = Path(__file__).parent / "testdata/card"


@pytest.fixture
def article():
    return json.loads((SAMPLE / "example.json").read_text(encoding="utf-8"))


def test_source_only(article):
    del article["card_copy"]
    article["report_date"] = article.pop("date")
    fields = card.card_copy(article)
    assert fields["title"] == article["title"]
    assert fields["summary"] == article["content"].split(". ")[0] + "."
    assert fields["illustration"] == "city" and not fields["figure"]


@pytest.mark.parametrize("invalid", [
    {"key": "../a"}, {"date": "2026-02-30"}, {"content": ""},
    {"card_copy": {"figure": "8개 시장"}}, {"card_copy": {"title": "9개 시장"}},
    {"card_copy": {"summary": "불복 절차를 검토하고 있습니다."}},
    {"card_copy": {"summary": "법정에서 물을 준비를 하고 있습니다."}},
    {"card_copy": {"summary": "가" * 301}},
])
def test_bad_input_never_uploads(article, tmp_path, invalid):
    upload = Mock()
    with pytest.raises(ValueError):
        card.make_card(article | invalid, tmp_path, upload, "test")
    upload.assert_not_called()


def test_one_image(article, tmp_path, monkeypatch):
    existing = tmp_path / "example.png"
    existing.touch()
    render = Mock(return_value=existing)
    monkeypatch.setattr(card, "render_card", render)
    upload = Mock(return_value="/cards/1.png")
    _, bullets, images = card.make_card(article, tmp_path, upload, "test")
    render.assert_called_once()
    upload.assert_called_once_with(existing, f"media/test/cards/{existing.name}")
    assert images == [{"url": "/cards/1.png", "caption": bullets[0]}]
    assert "검토할 수 있습니다." in bullets[0]


def test_no_retry(article, tmp_path, monkeypatch):
    render = Mock(side_effect=ValueError("영역 초과"))
    monkeypatch.setattr(card, "render_card", render)
    upload = Mock()
    with pytest.raises(ValueError, match="영역 초과"):
        card.make_card(article, tmp_path, upload, "test")
    render.assert_called_once()
    upload.assert_not_called()
