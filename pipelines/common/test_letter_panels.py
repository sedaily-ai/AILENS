import pytest

from letter_panels import build_panels, planning_note
from letter_visuals import visual_fields


def test_period_comparison_checks_both_endpoints():
    source = "올해 9월까지 국내 수출액은 55억 원이다. 지난해 연간 수출액(42억 원)을 넘어섰다."
    lead = "올해 9월까지 수출액이 55억 원으로 지난해 연간 수출액 42억 원을 넘었다."
    panel, = build_panels(source, [lead])
    assert panel["rows"] == [["지난해 연간", "42억 원"], ["올해 1~9월", "55억 원"]]
    for wrong in [lead.replace("55", "155"), lead.replace("55", "42").replace("42억 원을", "55억 원을"),
                  lead.replace("연간", "동기"), lead.replace("55억 원", "55억 원 이상")]:
        assert not build_panels(source, [wrong])
    assert not build_panels("본문\n\n---\n[공용 팩트시트]" + source, [lead])


def test_technology_and_status_have_distinct_anchors():
    lead = "칩을 사각 패널에 올린다."
    detail = "생산라인 1개를 운영 중이다. 이 생산라인을 2개까지 늘리는 방안도 검토 중이다."
    shape = "둥근 웨이퍼 대신 사각 패널을 쓰면 가장자리 손실이 줄어든다."
    source = " ".join([lead, detail, shape])
    assert "가장자리" in planning_note(source)
    body = [lead, "◾ 방식", detail, "◾ 이유", shape]
    fields = visual_fields([], source, body)
    assert [p["kind"] for p in fields["panels"]] == ["wafer", "status"]
    assert not fields.get("visuals")
    assert not build_panels(source, [lead, "◾ 투표", shape])
    assert not build_panels(source, [lead, lead, shape])


def test_economic_forecast_rejects_reversed_years():
    source = ("내년 성장률을 3.9%로 제시했다. 올해 국내 성장률 전망치인 3.8%보다 높다. "
              "소비자물가 상승률은 2.4%로 올해(2.7%)보다 낮다.")
    lead = "내년 성장률을 올해 전망치 3.8%보다 0.1%포인트 높은 3.9%로 제시했다."
    body = "소비자물가 상승률은 올해 2.7%에서 내년 2.4%로 둔화한다."
    assert build_panels(source, [lead, body])[0]["kind"] == "outlook"
    assert not build_panels(source, [lead, body.replace("2.7%에서 내년 2.4%", "2.4%에서 내년 2.7%")])


@pytest.mark.parametrize("bad", ["부산 50%", "부산 5억 원", "부산 5% 이상", "서울 25%", None])
def test_model_overview_requires_verbatim_parallel_evidence(bad):
    source = "참여율은 서울 25%, 부산 5%로 집계됐다."
    proposal = dict(kind="overview", subject="참여율", items=["서울 25%", "부산 5%"])
    assert build_panels(source, [source], [proposal])[0]["title"] == "참여율"
    assert not build_panels("예상 " + source, [source], [proposal])
    assert not build_panels(source, [source.replace("참여율", "점유율")], [proposal])
    proposal["items"][1] = bad
    assert not build_panels(source, [source], [proposal])


def test_unseen_topic_can_use_model_selected_lead_sequence():
    lead = "신청 절차는 온라인 접수, 현장 확인, 결과 통보 순이다."
    candidate = dict(kind="steps", items=["온라인 접수", "현장 확인", "결과 통보"])
    assert visual_fields([candidate], lead, [lead, "◾ 기간", "이후 공지"])["visuals"][0]["anchor"] == lead
    assert not visual_fields([candidate], "누락", [lead])
    assert not visual_fields([candidate], lead, [lead + " 계획을 철회했다."])


def test_eligibility_keeps_the_enrollment_period_distinct_from_the_offer_deadline():
    lead = "신규 계좌 개설 고객 대상 혜택을 연말까지 연장합니다. 계좌 개설 이후 30일간 할인합니다."
    assert build_panels(lead, [lead])[0]["rows"] == [
        ["대상", "신규 계좌 개설 고객"], ["기간", "계좌 개설 이후 30일간"], ["연장 기한", "연말까지"]]
    assert not build_panels(lead, [lead.replace("30일간", "3일간")])
    assert not build_panels(lead, [lead + " 혜택을 철회했습니다."])


def test_announcement_date_cannot_be_taken_from_an_unrelated_hearing():
    lead = "오는 23일 결과를 발표합니다. 심사위원회 심의·의결 절차를 거칠 예정입니다."
    assert build_panels(lead, [lead])[0]["kind"] == "conditions"
    assert not build_panels("오는 23일 회의가 열린다. 심사위원회 심의·의결 후 발표 예정이다.", [lead])
