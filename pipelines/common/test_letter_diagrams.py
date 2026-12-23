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
             rows=[["기존", "5년"], ["변경", "7년"]])
SECOND = dict(index=2, title="지역별 지원 비율", kind="amounts",
              rows=[["서울", "40%"], ["부산", "30%"]])


def run(*panels, approved=(0, 2), source=SOURCE, paragraphs=TEXT):
    def ask(prompt, data):
        assert "어떤가요?" not in data["paragraphs"].values()
        if prompt == DESIGN:
            return {"panels": panels}
        return {"decisions": {key: paragraphs.index(p["anchor"]) in approved for key, p in data["panels"].items()}}
    return enrich(LEGACY, source, paragraphs, ask=ask)


def test_render_both_without_exposing_source_or_duplicating_inline_metric():
    result = run(FIRST, SECOND)
    assert result == with_panels(result["panels"], TEXT, {})
    assert [p["slot"] for p in result["panels"]] == ["intro", "body"]
    assert result["panels"][1]["rows"] == [["서울", "40%"], ["부산", "30%"]]
    assert len(result["panel_digest"]) == 64
    assert run(SECOND, approved=()) == LEGACY
    assert run(SECOND, approved=[True]) == LEGACY
    assert run(FIRST, SECOND, approved=[2])["panels"][0]["anchor"] == LEAD
    assert run(SECOND, source=LEAD) == LEGACY
    assert run(FIRST, paragraphs=[LEAD]) == LEGACY
    assert run(dict(FIRST, index=4)) == LEGACY
    assert run(dict(FIRST, index=True)) == LEGACY
    assert run(dict(FIRST, title="대상 100명")) == LEGACY


@pytest.mark.parametrize("row", [
    ["서울", "0%"], ["서울", "4%"], ["서울", "40%", "잘못된 필드"],
    ["부산", "40%"], ["<b>", "40%"], [None, "40%"], None,
])
def test_unsafe_rows_do_not_replace_existing_visual(row):
    panel = deepcopy(SECOND)
    panel["rows"][0] = row
    assert run(panel) == LEGACY


@pytest.mark.parametrize("suffix", ["포인트", "p", "∼50%"])
def test_rate_not_points_or_range(suffix):
    text = DETAIL.replace("40%", "40%" + suffix)
    panel = deepcopy(SECOND)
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


def test_compound_units_and_bounds_are_not_stripped():
    from letter_diagrams import _options
    text = "3경 3974조 원, 900억 원을 넘는 금액, -46.55%, 2.9%포인트, 30억 원 이상, 729억 5200만 달러"
    assert _options({0: text}, text)[0] == ["3경 3974조 원", "-46.55%", "2.9%포인트", "729억 5200만 달러"]


def test_different_dates_and_unsourced_comparison():
    text = "6개월 수익률은 12월 22일 기준 -46.55%, 12월 10일 기준 -19.80%입니다."
    proposal = dict(index=0, title="6개월 수익률 비교", rows=[["주식형", "-46.55%"], ["재간접", "-19.80%"]])
    assert run(proposal, source=text, paragraphs=[text, "◾ 본문", DETAIL]) == LEGACY
    proposal["rows"] = [["주식형 12월 22일", "-46.55%"], ["재간접 12월 10일", "-19.80%"]]
    assert run(proposal, source=text, paragraphs=[text, "◾ 본문", DETAIL])["panels"][0]["kind"] == "conditions"
