from copy import deepcopy

import pytest

from letter_diagrams import DESIGN, enrich
from letter_panels import with_panels

LEAD = "가구당 지원 기간이 기존 5년에서 7년으로 늘었습니다."
DETAIL = "가구별 지원 비율은 서울 40%, 부산 30%로 결정됐습니다."
TEXT = [LEAD, "◾ 지역별 비율", DETAIL, "◾ 독자 투표", "어떤가요?"]
SOURCE = LEAD + " " + DETAIL
LEGACY = {"visuals": [{"kind": "metric", "anchor": DETAIL, "items": ["서울 40%"]}]}
FIRST = dict(index=0, title="기간 변화", kind="conditions",
             rows=[["기존", "5년", LEAD], ["변경", "7년", LEAD]])
SECOND = dict(index=2, title="지역별 지원 비율", kind="amounts",
              rows=[["서울", "40%", DETAIL], ["부산", "30%", DETAIL]])


def run(*panels, approved=(0, 2), source=SOURCE, paragraphs=TEXT):
    def ask(prompt, data):
        assert "어떤가요?" not in data["paragraphs"].values()
        return {"panels": panels} if prompt == DESIGN else {"approved": list(approved)}
    return enrich(LEGACY, source, paragraphs, ask=ask)


def test_render_both_without_exposing_source_or_duplicating_inline_metric():
    result = run(FIRST, SECOND)
    assert result == with_panels(result["panels"], TEXT, {})
    assert [p["slot"] for p in result["panels"]] == ["intro", "body"]
    assert result["panels"][1]["rows"] == [["서울", "40%"], ["부산", "30%"]]
    assert len(result["panel_digest"]) == 64
    assert run(SECOND, approved=()) == LEGACY
    assert run(SECOND, approved=[True]) == LEGACY
    assert run(FIRST, SECOND, approved=[2])["panels"][0]["anchor"] == DETAIL
    assert run(SECOND, source=LEAD) == LEGACY
    assert run(FIRST, paragraphs=[LEAD, LEAD]) == LEGACY
    assert run(dict(FIRST, index=4)) == LEGACY
    assert run(dict(FIRST, index=True)) == LEGACY
    assert run(dict(FIRST, title="대상 100명")) == LEGACY


@pytest.mark.parametrize("row", [
    ["서울", "0%", DETAIL], ["서울", "4%", DETAIL], ["서울", "40%", "지원 비율은 부산 40%"],
    ["부산", "40%", DETAIL], ["<b>", "40%", DETAIL], [None, "40%", DETAIL], None,
])
def test_unsafe_rows_do_not_replace_existing_visual(row):
    panel = deepcopy(SECOND)
    panel["rows"][0] = row
    assert run(panel) == LEGACY


@pytest.mark.parametrize("suffix", ["포인트", "p", "∼50%"])
def test_rate_not_points_or_range(suffix):
    text = DETAIL.replace("40%", "40%" + suffix)
    panel = deepcopy(SECOND)
    for row in panel["rows"]:
        row[2] = text
    assert run(panel, source=text, paragraphs=[LEAD, "◾ 본문", text]) == LEGACY


def test_error_switch_and_custom_design():
    def error(*args):
        raise TimeoutError
    assert enrich(LEGACY, SOURCE, TEXT, ask=error) is LEGACY
    custom = run(FIRST)
    assert enrich(custom, SOURCE, TEXT, ask=lambda *_: pytest.fail()) is custom


def test_switch(monkeypatch):
    monkeypatch.setenv("LETTER_DIAGRAMS", "0")
    assert enrich(LEGACY, SOURCE, TEXT, ask=lambda *_: pytest.fail()) is LEGACY
