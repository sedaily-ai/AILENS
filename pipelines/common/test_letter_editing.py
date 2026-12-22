import pytest

from letter_editing import editing_note
from letter_style import attribution_problems, editorial_problems, style_problems


@pytest.mark.parametrize("source, angle", [
    ("보도 내용을 반박했다. 회의가 미뤄졌다.", "부인"),
    ("서울경제신문이 타이거리서치에 의뢰해 조사했다.", "표본"),
    ("착공이 미뤄졌다.", "종전 일정"),
    ("진료를 7일 이내로 제한", "적용 조건"),
    ("점유율은 25%에서 30%로", "비교값"),
    ("발표 예정\n\n---\n[공용 팩트시트]\n착공이 미뤄졌다.", "누구에게 무슨 일"),
])
def test_angle(source, angle):
    assert angle in editing_note(source)


def test_commission_in_prose_only():
    source = "서울경제가 디지털자산 리서치 업체 타이거리서치에 의뢰해 분석했다."
    vote = "\n◾ 투표: 질문\n① 가 ② 나 ③ 다"
    assert not attribution_problems("[리드] " + source + vote, source)
    assert len(attribution_problems("[리드] 타이거리서치의 분석입니다." + vote + "\n[용어]\n" + source, source)) == 1
    assert not attribution_problems(vote, "다른 매체가 타이거리서치에 의뢰했다.")


def test_quoted_denial_and_unrelated_negative():
    source = '정부는 “초안을 작성하거나 공유한 사실이 없다”고 밝혔다.'
    deck = "\n[핵심 요약]\n- 정부가 초안 작성을 부인했습니다."
    assert not editorial_problems("[리드] 정부는 작성하지 않았다고 밝혔습니다." + deck, source)
    assert len(editorial_problems("[리드] 일정은 공개하지 않았다고 합니다." + deck, source)) == 1


def test_no_stock_ending_or_single_informal_lead():
    assert any("한다체" in p for p in style_problems("[리드] 정부가 발표한다. 일정은 정해졌습니다."))
    assert not style_problems('[리드] 정부는 “발표한다.”라고 밝혔습니다.')
    assert any("고정 결말" in p for p in style_problems("[리드] 마감됐습니다. 다음 확인 지점은 발표입니다."))
    assert not style_problems("[리드] 발표는 23일입니다.")


def test_retry_has_editing_note_and_stops_after_two_calls(tmp_path, monkeypatch):
    import importlib.util
    from pathlib import Path

    path = Path(__file__).resolve().parents[1] / "letters" / "pipeline.py"
    spec = importlib.util.spec_from_file_location("editing_test_pipeline", path)
    pipeline = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(pipeline)
    monkeypatch.setattr(pipeline.ddb_prompt, "load_prompt", lambda _: "편집")
    monkeypatch.setattr(pipeline, "build_content_rules", lambda: "")
    calls = []

    def generate(guide, message, **kwargs):
        calls.append((guide, message))
        return "[리드] 일정을 발표했습니다. 다음 확인할 지표는 매출입니다.\n◾ 투표: 질문\n① 가 ② 나 ③ 다"

    monkeypatch.setattr(pipeline, "call_text", generate)
    source = tmp_path / "input.txt"
    source.write_text("착공이 미뤄졌다.")
    assert pipeline.run_article("test", str(source), tmp_path).exists()
    assert len(calls) == 2
    assert "종전 일정" not in calls[0][0] and "종전 일정" in calls[0][1] and "고정 결말을 빼고" in calls[1][1]
    calls.clear()
    source.write_text("정부는 보도를 반박했다.")
    with pytest.raises(ValueError, match="반박"):
        pipeline.run_article("denial", str(source), tmp_path)
    assert len(calls) == 2
    assert not (tmp_path / "denial" / "레터.md").exists()


def test_missing_denial_actor_is_reviewed_separately():
    source = "국무조정실은 보도를 반박했다."
    raw = "[제목] 보도 반박\n[리드] 보도를 반박했습니다.\n◾ 투표: 질문\n① 가 ② 나 ③ 다\n[핵심 요약]\n- 국무조정실은 보도를 반박했습니다."
    assert attribution_problems(raw, source) == ["리드에 원문 반박 주체(국무조정실)를 명시한다"]
    assert not editorial_problems(raw, source)


def test_quote_preserves_condition_and_ignores_fact_sheet():
    source = '관계자는 “수요도 견고해 신제품 출시에 맞춰 사업도 개선될 여지가 크다”고 말했다.'
    shortened = '"수요도 견고해 사업도 개선될 여지가 크다"고 말했습니다.'
    assert editorial_problems(shortened, source + "\n\n---\n[공용 팩트시트]\n" + shortened)
    assert not editorial_problems('"신제품 출시에 맞춰 사업도 개선될 여지가 크다"고 말했습니다.', source)
    assert not editorial_problems("수요도 견고해 사업이 개선될 여지가 있다고 말했습니다.", source)


def test_normalize_deck_and_report_date():
    from letter_editing import normalize_letter
    source = "[원문 보도일 (사건일과 구분)] 2026-12-20\n본문"
    raw = "2025년 12월 20일\n-- 자료: 서울경제신문(2025년 12월 20일)\n[핵심 요약]\n- 가입니다.\n- 나입니다."
    result = normalize_letter(raw, source)
    assert result.startswith("2025년 12월 20일\n-- 자료: 서울경제신문(2026년 12월 20일)")
    assert result.endswith("- 가입니다. 나입니다.")
    assert normalize_letter(result, source) == result
    for extra in ["\n- 다입니다.", "\n\n- 다입니다."]:
        assert normalize_letter(raw + extra, "") == raw + extra
    assert normalize_letter(raw, "본문").startswith("2025년 12월 20일\n-- 자료: 서울경제신문(2025년")


def test_opening_keeps_reader_conditions_and_prioritizes_denial():
    fees = "[원문 제목] 수수료 할인 혜택\n신규 고객에게도 일부 비용을 부과한다."
    assert "내는 비용" in editing_note(fees)
    assert "부인" in editing_note(fees + " 정부는 보도를 반박했다.")
    rule = "[원문 제목] 제도화 전 간담회\n개정안은 지역을 제한한다."
    assert "개정안대로라면" in editing_note(rule)
    assert "개정안대로라면" not in editing_note(rule.split("\n")[0] + "\n\n---\n[공용 팩트시트]\n지역을 제한한다.")
    assert "종전 일정" not in editing_note("대상 기관을 발표한다. " * 50 + "다른 회의가 미뤄졌다.")


def test_extra_agenda_hint_preserves_corrections_and_related_paragraphs():
    from letter_editing import side_topics
    article = "[원문 제목] 지역 개발 발표\n\n지역 개발 계획을 발표했다.\n계약 조건을 바꿨다.\n"
    assert list(side_topics(article + "아울러 별도 예산안을 논의했다.")) == [3]
    assert not side_topics(article + "아울러 개발 예산안을 논의했다.")
    assert not side_topics(article + "아울러 앞선 보도를 반박했다.")
    assert not side_topics(article + "아울러 지원 예외를 밝혔다.")
    assert not side_topics(article + "중요한 후속 설명이다.")


def test_price_alone_does_not_support_profitability_heading():
    letter = "◾ 수익성이 역전되는 시점\n평균판매가격이 올랐습니다.\n◾ 투표: 질문\n① 가 ② 나 ③ 다"
    assert any("가격 지표" in p for p in attribution_problems(letter, ""))
    assert not attribution_problems(letter.replace("평균판매가격이", "이익률과 평균판매가격이"), "")


def test_extra_agenda_in_last_section_is_feedback_only():
    source = "[원문 제목] 지역 개발 추진\n지역 개발을 추진한다.\n예산을 배정했다.\n아울러 당정은 정년 연장에 따른 고용 감소 대책을 추진한다."
    letter = "◾ 다른 안건\n아울러 당정은 정년 연장에 따른 고용 감소 대책을 추진합니다.\n◾ 투표: 질문\n① 가 ② 나 ③ 다"
    assert any("추가 안건" in p for p in attribution_problems(letter, source))
    assert not editorial_problems(letter, source)


def test_missing_title_marker_gets_feedback():
    raw = "[실제 제목]\n[리드] 발표했습니다.\n◾ 투표: 질문\n① 가 ② 나 ③ 다\n[핵심 요약]\n- 요약입니다."
    assert any("제목" in issue for issue in attribution_problems(raw, "본문"))
    assert not attribution_problems(raw.replace("[실제 제목]", "[제목] 실제 제목"), "본문")


def test_opening_repetition_preserves_rebuttal_and_new_detail():
    from letter_style import repeats_sentence
    sentence = "정부가 오는 23일 공공기관 지방 이전 대상 기관과 지역별 배치 계획을 발표할 예정입니다."
    assert repeats_sentence(sentence, sentence.replace("정부가", "정부는"))
    assert not repeats_sentence(sentence, "공공기관 지방 이전 대상 기관 직원에게는 별도 지원을 검토합니다.")
    assert not repeats_sentence("발표했습니다.", "발표했습니다.")
    raw = f"[제목] 발표\n[리드] {sentence}\n◾ 배치 계획\n{sentence}\n◾ 투표: 질문\n① 가 ② 나 ③ 다\n[핵심 요약]\n- {sentence}"
    assert len([p for p in attribution_problems(raw, "") if "겹친다" in p]) == 2
    assert not any("겹친다" in p for p in attribution_problems(raw, "정부는 보도를 반박했다."))


def test_account_channel_is_checked_per_company():
    source = "가증권은 비대면 계좌를 처음 개설한 고객에게 지급한다. 나증권은 계좌를 개설한 고객에게 지급한다."
    raw = "[리드] 가증권은 계좌를 처음 개설한 고객에게 지급합니다. 나증권은 비대면 계좌를 개설한 고객에게 지급합니다."
    assert any("가증권의 비대면" in p for p in attribution_problems(raw, source))
    assert not any("비대면" in p for p in attribution_problems(source, source))
    assert not any("비대면" in p for p in attribution_problems(raw, "원문\n\n---\n[공용 팩트시트]\n" + source))


def test_poll_after_glossary_survives_reader_parsing():
    from letter_parse import parse_letters
    from letter_editing import normalize_letter
    poll = "◾ 투표: 질문\n① 하나 ② 둘 ③ 셋"
    raw = "[제목] 정책\n[리드] 정책입니다.\n-- 자료: 서울경제신문\n[핵심 요약]\n- 요약입니다.\n[용어] 정책 | 뜻\n" + poll
    fixed = normalize_letter(raw, "")
    assert parse_letters(fixed)[-2:] == poll.splitlines()
    assert fixed.count(poll) == 1 and normalize_letter(fixed, "") == fixed
    assert normalize_letter(raw.replace("③", ""), "") == raw.replace("③", "")


def test_price_forecast_does_not_erase_intermediate_rise():
    source = "내년 2.36달러까지 오를 평균판매가격은 2030년에는 1.44달러로 올해(1.67달러)보다 낮아질 전망이다."
    wrong = "[제목] 가격 전망\n[리드] 가격 전망입니다.\n[핵심 요약]\n- 평균판매가격은 2030년까지 하락할 전망입니다."
    assert "내년 상승 후 하락" in editing_note(source)
    assert any("가격 전망에서" in p for p in attribution_problems(wrong, source))
    for wording in ["내년 반등 후 2030년까지 하락할", "내년 상승 후 2030년까지 하락할", "2030년에 올해보다 낮아질"]:
        assert not any("가격 전망에서" in p for p in attribution_problems(wrong.replace("2030년까지 하락할", wording), source))
    assert "내년 상승 후 하락" not in editing_note("가격 전망\n\n---\n[공용 팩트시트]\n" + source)
    assert "내년 상승 후 하락" not in editing_note("내년 오를 가격입니다. 2030년에는 수요가 올해보다 낮습니다.")


def test_distinguish_proposal_from_current_law_in_vote():
    poll = "◾ 투표: 제한을 어떻게 보십니까\n① 완화 ② 현행대로 유지 ③ 유보"
    assert any("현행" in p for p in attribution_problems(poll, "개정안에 담긴 조건이다."))
    assert not attribution_problems(poll.replace("현행대로", "개정안대로"), "개정안을 발표했다.")
    assert not attribution_problems(poll, "현행 법과 개정안을 비교했다.")


def test_repeated_prices_and_unsupported_margin():
    source = "내년 2.36달러까지 오를 가격은 2030년에는 올해보다 낮아진다. 영업이익이 현재 70~80%다."
    values = "올해 1.67달러, 내년 2.36달러, 2030년 1.44달러입니다."
    raw = f"[제목] 가격 전망\n[리드] {values}\n◾ 수익\n영업이익률이 70~80%입니다.\n[핵심 요약]\n- {values}"
    issues = attribution_problems(raw, source)
    assert any("같은 가격" in p for p in issues)
    assert any("영업이익률" in p for p in issues)
    fixed = raw.replace("영업이익률", "영업이익").replace("- " + values, "- 내년 상승 후 하락합니다.")
    assert not any("같은 가격" in p or "영업이익률" in p for p in attribution_problems(fixed, source))


def test_price_order_and_quote_boundaries():
    from letter_editing import plan_letter
    source = (
        "[원문 보도일 (사건일과 구분)] 2026-12-20\n[원문 제목] 가격 전망\n\n"
        "발표자는 “조사가 끝났다. 자료를 공개한다”고 말했다.\n"
        "내년 2.36달러까지 오를 가격은 2030년에는 올해보다 낮아진다. 매출은 늘 전망이다. 판매량이 더 크게 늘기 때문이다."
    )
    plan = plan_letter(source)
    assert plan and plan.topic == "가격 전망"
    assert [(r.paragraph, r.sentence) for r in plan[1:]] == [(2, 2), (2, 1), (2, 3)]
    assert all(ref.text in source for ref in plan[1:])
    assert plan_letter(source.replace(" 판매량이", "\n판매량이")) is None


def test_rules_use_three_distinct_sentences_not_metadata():
    from letter_editing import plan_letter
    source = (
        "[원문 제목] 개정안 발표\n정부가 회의를 제안했다.\n"
        "관계자는 “논의 중이다. 곧 공개한다”고 말했다. 개정안은 기간을 7일 이내로 제한한다. 업계가 우려했다."
    )
    plan = plan_letter(source)
    assert plan and plan.lead.sentence == 2 and plan.body.sentence == 3
    assert plan_letter(source.replace(" 업계가 우려했다.", "\n\n---\n[공용 팩트시트]\n업계가 우려했다.")) is None
    assert plan_letter(source + " 정부는 보도를 반박했다.") is None
    assert plan_letter(source + " 서울경제가 조사기관에 의뢰했다.") is None
    assert plan_letter("[원문 제목] 개정안 발표\n정부가 회의를 제안했다. 개정안은 기간을 제한해 업계가 우려했다.") is None
    assert "리드 — 2문단 2문장" in editing_note(source, use_plan=True)
    assert "원문 본문 기준 편집안" not in editing_note(source)
    assert editing_note("짧은 기사", use_plan=True) == editing_note("짧은 기사")


def test_benefits_and_announcement_plans_skip_side_topics():
    from letter_editing import plan_letter
    fees = "수수료 경쟁이 시작됐다.\n가사는 수수료를 면제하되 세금은 부과한다.\n나사는 두 비용을 모두 면제한다."
    assert plan_letter(fees).body.paragraph == 3
    policy = "[원문 제목] 공공기관 이전 발표\n공공기관 이전을 추진한다.\n심의를 거쳐 발표한다.\n"
    assert plan_letter(policy + "종사자 지원 방안을 검토한다.").lead.paragraph == 2
    assert plan_letter(policy + "아울러 별도 지원 방안을 검토한다.") is None


def test_non_face_to_face_qualification_for_open_synonyms():
    source = "나무증권에서 비대면 계좌를 처음 개설하거나 휴면 고객이면 대상이다."
    raw = "[리드] 가증권은 비대면 계좌를 개설하고, 나무증권에서 처음 계좌를 열거나 휴면 고객이면 대상입니다."
    assert any("나무증권의 비대면" in p for p in attribution_problems(raw, source))
    for sentence in ("나무증권에서 처음 비대면 계좌를 열거나 휴면 고객이면 대상입니다.",
                     "나무증권에서 혜택을 제공하고 가증권은 계좌를 개설한 고객에게 지급합니다."):
        assert not any("비대면" in p for p in attribution_problems("[리드] " + sentence, source))


def test_nested_quote_typography_preserves_all_words():
    from letter_editing import quote_problems

    article = "관계자는 “기업 ‘가나다’가 지난해 수출한 금액은 22억 달러”라고 말했다."
    raw = """관계자는 "기업 '가나다'가 지난해 수출한 금액은 22억 달러"라고 말했습니다."""
    assert not quote_problems(raw, article)
    for changed in (raw.replace("22억", "23억"), raw.replace("지난해 ", ""), raw.replace("'", "")):
        assert quote_problems(changed, article)
