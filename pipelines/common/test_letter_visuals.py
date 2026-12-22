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
