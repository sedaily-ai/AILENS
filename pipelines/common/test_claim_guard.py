from claim_guard import (
    build_numeric_guardrail,
    numeric_claims,
    original_article,
    podcast_script_issues,
    unsupported_numeric_claims,
)


def test_count_synonyms_are_same_claim_class():
    article = "은행들이 기준을 총 73번 바꿨다."
    assert unsupported_numeric_claims("변경은 73차례였다.", article) == []


def test_changed_unit_meaning_is_rejected():
    article = "은행들이 기준을 총 73번 바꿨다."
    assert unsupported_numeric_claims("비율은 73%였다.", article) == ["73:percent"]


def test_fact_sheet_cannot_legalize_invented_number():
    article = "원문에는 증가율이 없다.\n\n---\n[공용 팩트시트]\n증가율은 20%다."
    assert original_article(article) == "원문에는 증가율이 없다."
    assert unsupported_numeric_claims("증가율은 20%입니다.", article) == ["20:percent"]


def test_money_units_are_not_interchangeable():
    article = "투자액은 30억 원이다."
    assert ("30", "krw_eok") in numeric_claims(article)
    assert unsupported_numeric_claims("투자액은 30조 원입니다.", article) == ["30:krw_jo"]


def test_decimal_and_comma_normalization():
    article = "목표는 1.50%이며 투자액은 1,000억 원이다."
    output = "목표는 1.5%, 투자액은 1000억 원입니다."
    assert unsupported_numeric_claims(output, article) == []


def test_guardrail_is_compact_and_does_not_demand_coverage():
    guard = build_numeric_guardrail("수요는 165GW, 증가율은 20%다.")
    assert "165:power_gw" in guard
    assert "20:percent" in guard
    assert "모두 사용하라는 뜻이 아니다" in guard
    assert "새로 계산하지 않는다" in guard


def test_podcast_guardrail_allows_only_equivalent_sensory_explanation():
    guard = build_numeric_guardrail("감소율은 78%다.", allow_explanatory_conversion=True)
    assert "감각적 비유" in guard
    assert "의미가 정확히 같을 때만" in guard


def test_text_without_high_risk_numbers_is_clean():
    assert unsupported_numeric_claims("정책이 발표됐습니다.", "정부가 정책을 발표했다.") == []


def _podcast(body: str) -> str:
    filler = "짧은 문장입니다. " * 120
    return (
        "금리는 내렸는데 왜 이자는 그대로일까요?\n\n"
        "같은 뉴스, 네 가지 시선. AILENS입니다.\n\n"
        + body + filler
        + "\n\n같은 뉴스, 네 가지 시선. AILENS였습니다."
    )


def test_valid_podcast_shape_is_clean():
    assert podcast_script_issues(_podcast("차분히 맥락을 살펴보겠습니다. ")) == []


def test_podcast_forbidden_speaker_and_missing_closing_are_flagged():
    text = "여러분, 무엇이 달라질까요? " + ("설명입니다. " * 120)
    issues = podcast_script_issues(text)
    assert any("여러분" in issue for issue in issues)
    assert "고정 클로징 누락" in issues


def test_podcast_long_sentence_is_flagged():
    issues = podcast_script_issues(_podcast("가" * 80 + ". "))
    assert any("70자 초과" in issue for issue in issues)
