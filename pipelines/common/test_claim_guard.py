from claim_guard import (
    build_numeric_guardrail,
    build_party_guardrail,
    numeric_claims,
    original_article,
    podcast_script_issues,
    unsupported_numeric_claims,
    unsupported_party_terms,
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


def test_korean_age_group_suffix_is_not_machine_count():
    assert unsupported_numeric_claims("60대부터 적용됩니다.", "정년 제도를 바꾼다.") == []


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


def _podcast_of_length(n: int) -> str:
    head = "금리는 내렸는데 왜 이자는 그대로일까요?\n\n같은 뉴스, 네 가지 시선. AILENS입니다.\n\n"
    tail = "\n\n같은 뉴스, 네 가지 시선. AILENS였습니다."
    return head + "가" * max(0, n - len(head) - len(tail)) + tail


def test_podcast_length_accepts_1min_and_transition_v9():
    from claim_guard import PODCAST_MAX_CHARS, PODCAST_MIN_CHARS

    assert podcast_script_issues(_podcast_of_length(450)) == []  # 1분 지침 목표 380~520자
    assert podcast_script_issues(_podcast_of_length(1000)) == []  # 2~3분 지침(v9) — 전환 기간에도 통과
    assert any("너무 짧음" in i for i in podcast_script_issues(_podcast_of_length(PODCAST_MIN_CHARS - 50)))
    assert any("너무 김" in i for i in podcast_script_issues(_podcast_of_length(PODCAST_MAX_CHARS + 50)))
    # 처음 지침(1,800~2,500자, 약 4분)으로 쓴 대본은 길다고 반려된다
    assert any("너무 김" in i for i in podcast_script_issues(_podcast_of_length(2200)))


def test_podcast_forbidden_speaker_and_missing_closing_are_flagged():
    text = "여러분, 무엇이 달라질까요? " + ("설명입니다. " * 120)
    issues = podcast_script_issues(text)
    assert any("여러분" in issue for issue in issues)
    assert "고정 클로징 누락" in issues


# ── 정당 여야 표기 ──

def test_party_term_not_in_article_is_unsupported():
    article = "장동혁 국민의힘 대표가 이기인 개혁신당 위원장을 찾는다. 여권의 탄핵 추진에 반대한다."
    assert unsupported_party_terms("여당 대표가 단식장을 찾는다.", article) == ["여당"]
    assert unsupported_party_terms("국민의힘 대표가 단식장을 찾는다.", article) == []


def test_party_term_used_in_article_is_allowed_including_compound_words():
    article = "야권 정당과 시민사회가 참여하는 범야권 공동투쟁위원회를 제안했다. 여권의 추진에 반대한다."
    assert unsupported_party_terms("범야권 공동투쟁위가 여권의 추진에 반대한다.", article) == []


def test_fact_sheet_cannot_legalize_party_term():
    article = "국민의힘 대표가 방문한다.\n\n---\n[공용 팩트시트]\n여당 대표가 방문한다."
    assert unsupported_party_terms("여당 대표가 방문한다.", article) == ["여당"]


def test_party_guardrail_only_for_party_articles():
    assert build_party_guardrail("삼성전자가 신제품을 공개했다.") == ""
    text = build_party_guardrail("국민의힘 대표가 야권 공조를 말했다.")
    assert "취재 원문에 쓰인 여야 표현: 야권\n" in text
    assert "원문에 없는 여당" in text
