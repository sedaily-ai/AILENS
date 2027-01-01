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


@pytest.fixture
def automatic():
    article = dict(key="10000001", date="2027-01-01", title="가상시 상점가 개선 사업 보류",
                   content="이 기사는 시그널에 표출됐습니다. 가상시 상인회는 12억 원을 제안했다. 위원회는 5개 항목의 보완을 요구했다.")
    article["letter_raw"] = """[제목] 가상시 상점가 개선 사업 보류

[리드] 이 기사는 시그널에 표출됐습니다. 가상시 상인회가 제안한 개선 사업의 규모는 12억 원입니다.

◾ 보완할 항목
심사위원회는 공사비와 임대료 등 5개 항목의 보완을 요구했습니다.

◾ 투표: 어느 쪽에 동의하십니까
가상시 사업을 다시 검토해야 한다고 생각합니다.

[핵심 요약]
- 가상시의 상점가 개선 사업 심사가 보류됐습니다.
"""
    return article


def test_auto_preserves_context_and_caption(automatic):
    fields = card.card_copy(automatic)
    text = card.caption(fields)
    assert fields["scene"] == "press"
    assert "12억 원" in text and "5개 항목" in text
    assert "표출" not in text and "투표" not in text and "생각합니다" not in text


@pytest.mark.parametrize("bad", ["", "12억 원", "5개 항목"])
def test_auto_holds_weak_or_unsubstantiated_card(automatic, tmp_path, bad):
    automatic["letter_raw"] = automatic["letter_raw"].replace(bad, "99억 원") if bad else ""
    upload = Mock()
    with pytest.raises(ValueError):
        card.make_card(automatic, tmp_path, upload, "test")
    upload.assert_not_called()


def test_auto_preserves_manual_copy(automatic):
    automatic["card_copy"] = {"summary": "사업은 보류됐습니다."}
    assert card.card_copy(automatic)["summary"] == "사업은 보류됐습니다."


@pytest.fixture
def copy_lines():
    return ["상점가 개선 사업 심사 보류", "심사위원회는 공사비와 임대료 등 5개 항목의 보완을 요구했습니다.",
            "가상시 상인회가 제안한 사업 규모는 12억 원입니다.", "상인회는 보완 자료를 제출할 계획입니다."]


@pytest.mark.parametrize("line", [
    "제출한 보완 서류를 다시 검토할 예정이에요.", "심사위원회는 신청서를 다시 검토한다.",
    "향후 심사위원회의 결정에 관심이 쏠립니다.", "내년에 공사를 시작할 예정입니다.",
    "임대료 예산은 모두 92억 원으로 책정됐습니다.", "이 중 5개 항목을 다시 살필 계획입니다.",
    "시장이 공식 발표했어요. 신청은 마감됐습니다.", "지원할 수 있는 조건을 갖춘 셈입니다.",
])
def test_auto_rejects_bad_copy(automatic, copy_lines, line):
    copy_lines[3] = line
    with pytest.raises(ValueError):
        card.card_copy(automatic | {"card_lines": copy_lines})


def test_separate_card_copy_and_visuals(automatic, copy_lines):
    from letter_visuals import split_visuals
    figures = [{"kind": "metric", "items": ["사업비 12억 원"]}, {"kind": "metric", "items": ["보완할 5개 항목"]}]
    body, data = split_visuals("기사 본문\nLENS_VISUALS: " + json.dumps(
        [{"kind": "card", "items": copy_lines}, *figures], ensure_ascii=False))
    assert body == "기사 본문" and data[:2] == figures
    automatic.pop("letter_raw")
    result = card.card_copy(automatic | {"card_lines": data[-1]["items"]})
    assert result["details"] == copy_lines[2:]
    for bad in (None, [], copy_lines[:3], copy_lines[:3] + [copy_lines[1]]):
        with pytest.raises(ValueError):
            card.card_copy(automatic | {"card_lines": bad})
