import pytest

from letter_editing import editing_note
from letter_style import attribution_problems, editorial_problems, style_problems


@pytest.mark.parametrize("source, angle", [
    ("보도 내용을 반박했다. 회의가 미뤄졌다.", "부인"),
    ("서울경제신문이 타이거리서치에 의뢰해 조사했다.", "표본"),
    ("착공이 미뤄졌다.", "종전 일정"),
    ("진료를 7일 이내로 제한", "적용 조건"),
    ("점유율은 25%에서 30%로", "비교값"),
    ("발표 예정\n\n---\n[공용 팩트시트]\n착공이 미뤄졌다.", "구체적인 행동"),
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
    raw = "[리드] 보도를 반박했습니다.\n◾ 투표: 질문\n① 가 ② 나 ③ 다\n[핵심 요약]\n- 국무조정실은 보도를 반박했습니다."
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
