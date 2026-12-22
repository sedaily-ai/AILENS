import json

import pytest

from letter_visuals import split_visuals, visual_fields
from letter_style import editorial_problems

EXAMPLES = [
    ("bars", ["수도권은 25%", "비수도권은 5%"]),
    ("metric", ["연구용역비 2억 원"]),
    ("timeline", ["2029년 7월 준공", "2037년 8월 준공"]),
    ("compare", ["특별법 제정", "개별 법률 개정"]),
    ("steps", ["대상자 선정", "서류 제출", "최종 심사"]),
]


@pytest.mark.parametrize("kind,items", EXAMPLES)
def test_evidence_required_in_both_documents(kind, items):
    proposal = {"kind": kind, "items": items}
    text = ", ".join(items)
    body, data = split_visuals("본문\nLENS_VISUALS: " + json.dumps([proposal]))
    assert body == "본문"
    paras = ["리드", "◾ 근거", text]
    assert visual_fields(data, text, paras) == {"visuals": [{**proposal, "anchor": text}]}
    assert not visual_fields(data, "본문\n\n---\n[공용 팩트시트]" + text, paras)
    assert not visual_fields(data, text, ["◾ 근거", "정정"])
    assert not visual_fields(data, text, ["리드", "◾ 투표: 질문", text])


@pytest.mark.parametrize("tail", ["[]", "{}", "[{", "null", "[null]", "[[1]]", '{"a":1}', "[" * 1250])
def test_broken_metadata_never_rendered(tail):
    body, data = split_visuals("본문\nLENS_VISUALS: " + tail + "\nFACT_IDS: [1, 2]")
    assert body == "본문\nFACT_IDS: [1, 2]"
    assert not visual_fields(data, "본문", ["◾ 근거", "본문"])


@pytest.mark.parametrize("kind,items", [
    ("bars", ["서울은 101%", "부산은 1%"]),
    ("bars", ["서울은 -25%", "부산은 1%"]),
    ("timeline", ["2037년 준공", "2029년 준공"]),
    ("metric", ["원문 밖 숫자"]),
    ("compare", ["반복 문장", "반복 문장"]),
    ("html", ["<script>"]),
    ([], [None]),
])
def test_invalid_values(kind, items):
    text = str(items)
    assert not visual_fields([dict(kind=kind, items=items)], text, ["◾ 근거", text])


def test_editorial_checks():
    source = "21일 정치권에 따르면 두 의원은 최근 간담회를 열었다. 이르면 내년 초 발의한다."
    assert len(editorial_problems("[리드] 21일 의원들은 간담회를 열었습니다. 내년 초 발의합니다.", source)) == 2
    assert not editorial_problems("[리드] 최근 간담회를 열었습니다. 이르면 내년 초 발의합니다.", source)
    assert editorial_problems("[제목] 한국인 계정의 손실", "한국인 추정 계정")
    denial = "국무조정실은 초안을 작성하거나 공유한 사실이 없다고 밝혔다."
    assert len(editorial_problems("[리드] 초안을 공유했습니다.", denial)) == 2
    assert not editorial_problems("[리드] 정부는 부인했습니다.\n[핵심 요약]\n- 정부가 반박했습니다.", denial)


def test_partial_comparison_retains_only_exact_metric():
    source = "5개 단지의 설비용량은 2.52GW다. 정부 목표는 25GW다."
    data = [{"kind": "compare", "items": ["5개 단지의 설비용량은 2.52GW다", "정부 목표는 25GW다"]}]
    paragraph = "5개 단지의 설비용량은 2.52GW입니다."
    result = visual_fields(data, source, ["◾ 설비", paragraph])
    assert result["visuals"] == [{"kind": "metric", "anchor": paragraph, "items": ["5개 단지의 설비용량은 2.52GW"]}]


def test_does_not_turn_qualified_or_partial_value_into_exact_percentage():
    data = [{"kind": "bars", "items": ["수도권은 25%", "부산은 5%"]}]
    for source in ["비수도권은 25%, 부산은 5%", "수도권은 25% 이상, 부산은 5%", "수도권은 25%포인트, 부산은 5%"]:
        assert not visual_fields(data, source, ["◾ 비교", source])


def test_wrong_equivalence_and_ratio():
    source = "5개 단지의 설비용량 2.52GW는 목표 25GW의 약 10분의 1이다."
    wrong = "[핵심 요약]\n- 단지의 설비용량 2.52GW는 정부가 2035년 목표로 잡은 해상풍력 설비용량 25GW에 해당합니다."
    assert editorial_problems(wrong, source)
    assert not editorial_problems(wrong.replace("25GW에", "25GW의 약 10분의 1에"), source)
    assert not editorial_problems("설비용량 2.52GW는 작년 2.52GW와 같습니다.", source)


def test_campus_sample_preserves_dates_and_only_renders_confirmed_budget():
    source = ("21일 정치권에 따르면 두 의원은 최근 간담회를 열었다. "
              "이르면 내년 초 발의할 예정이다. 대학도시 관련 연구용역비 2억 원이 반영됐다.")
    text = "내년도 예산에는 대학도시 관련 연구용역비 2억 원이 반영됐습니다."
    assert not editorial_problems("[리드] 최근 간담회를 열었습니다. 이르면 내년 초 발의합니다.", source)
    proposal = {"kind": "metric", "items": ["대학도시 관련 연구용역비 2억 원"]}
    assert visual_fields([proposal], source, ["◾ 연구용역", text]) == {"visuals": [{**proposal, "anchor": text}]}


def test_unverified_count_is_rejected():
    from claim_guard import unsupported_numeric_claims

    assert "3:count" in unsupported_numeric_claims("3차례 연기됐다.", "3년 사이 일정이 바뀌었다.")


@pytest.mark.parametrize("kind,proposal,source,paragraph,focus", [
    ("metric", ["전체 생산능력의 70%를 LTA로"], "전체 생산능력의 70%를 LTA로 채울 계획이다.",
     "전체 생산능력의 70%를 장기공급계약으로 채울 계획입니다.", "전체 생산능력의 70%"),
    ("metric", ["상품... 최대 24개월간 일부 이용료 면제"], "대상자에게 최대 24개월간 일부 이용료 면제",
     "신규 회원에게 최대 24개월간 일부 이용료를 면제합니다.", "최대 24개월간"),
    ("compare", ["초진 제한", "처방 기간 또한 7일 이내로 제한"], "처방 기간 또한 7일 이내로 제한한다.",
     "처방 기간도 7일 이내로 제한하는 안입니다.", "7일 이내로 제한"),
])
def test_fallback_emphasis_preserves_context(kind, proposal, source, paragraph, focus):
    data = [{"kind": kind, "items": proposal}]
    assert visual_fields(data, source, ["◾ 근거", paragraph]) == {"inline_focus": {"anchor": paragraph, "text": focus}}
    assert not visual_fields(data, "다른 내용", ["◾ 근거", paragraph])
    assert not visual_fields(data, source, ["◾ 근거", paragraph, paragraph])


def test_no_chart_or_emphasis_for_unverified_or_mixed_units():
    prices = ["기존 가격 3달러", "변경 가격 5달러"]
    text = ", ".join(prices)
    assert not visual_fields([{"kind": "bars", "items": prices}], text, ["◾ 가격", text])
    assert not visual_fields([], text, ["◾ 가격", text])


def test_daily_amounts_require_the_same_date_value_pairs_in_both_texts():
    source = "17일 기준 예탁금은 87조 3127억 원으로 16일(87조 9927억 원)보다 줄었다. 15일 89조 7882억 원이었다."
    text = "예탁금은 15일 89조 7882억 원, 16일 87조 9927억 원, 17일 87조 3127억 원입니다."
    data = [{"kind": "metric", "items": ["예탁금은 87조 3127억 원으로 16일(87조 9927억 원)보다 감소"]}]
    expected = {"kind": "timeline", "anchor": text, "subject": "예탁금",
                "items": ["15일 89조 7882억 원", "16일 87조 9927억 원", "17일 87조 3127억 원"]}
    assert visual_fields(data, source, ["◾ 예탁금", text]) == {"visuals": [expected]}
    for bad in [source.replace("17일", "18일"), source.replace("87조 3127", "87조 3427"),
                source.replace("17일", "지난달 17일"), source.replace("15일", "거래액은 15일"),
                source.replace("15일", "15일 약"), source.replace("예탁금", "거래액")]:
        assert "visuals" not in visual_fields(data, bad, ["◾ 예탁금", text])


def test_auto_visuals_without_model_hints_respect_sections_and_poll():
    funding = "정부는 일자리·서민금융·주거 등 세 분야를 지원합니다."
    quote = '장관은 "다음 달부터 지원 신청을 받겠습니다"라고 말했습니다.'
    shape = "둥근 웨이퍼 대신 사각 패널을 사용합니다."
    body = [quote, "◾ 지원", funding, shape, "◾ 일정", quote, "◾ 투표: 질문", shape]
    source = funding + quote + shape
    assert visual_fields([], source, body)["visuals"] == [
        dict(kind="topics", items=["일자리", "서민금융", "주거"], anchor=funding)]
    body = ["◾ 지원", funding, shape, "◾ 일정", quote, "◾ 기판", shape + " 설명"]
    assert [v["kind"] for v in visual_fields([], source, body)["visuals"]] == ["topics", "quote"]
    assert not visual_fields([], "다른 내용", body)
    assert not visual_fields([], source, ["◾ 투표: 선택", funding])


def test_auto_diagram_and_attribution():
    shape = "둥근 웨이퍼 대신 사각 패널을 사용합니다."
    assert visual_fields([], shape, ["◾ 모양", shape])["visuals"][0]["items"] == ["둥근 웨이퍼", "사각 패널"]
    items = ["보도에서 물량이 줄었다고 했지만", "제가 본 통계에서는 물량이 늘었습니다"]
    body = '장관은 "' + ' '.join(items) + '"라고 설명했습니다.'
    result = visual_fields([dict(kind="compare", items=items)], body, ["◾ 발언", body])
    assert result["visuals"] == [dict(kind="quote", anchor=body, items=[' '.join(items)])]
    assert not visual_fields([], body.replace("늘었", "줄었"), ["◾ 발언", body])


def test_auto_context_needs_matching_phrase_and_complete_sentence():
    body = "정부가 내년 경제 전망을 내놓았습니다. 경상성장률은 8.7%로 내다봤고, 소비자물가도 전망했습니다."
    result = visual_fields([], body, ["◾ 지표", body])
    assert result["visuals"][0] == dict(kind="context", anchor=body, items=["경상성장률은 8.7%"])
    for source in (body.replace("8.7%", "18.7%"), body.replace("8.7%", "8.7%포인트"), "다른 지표"):
        assert not visual_fields([], source, ["◾ 지표", body])
