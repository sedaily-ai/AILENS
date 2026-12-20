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


# ── 원문 수치의 같은 값 다른 표기(2026-12-12 영상 오탐) ──

def test_spaced_compound_amount_matches_converted_units():
    article = "외국인이 6거래일간 6조 7892억 원을 팔았다. 지원액은 8조 5000억 원, 손실보전금은 1조 674억 원이다."
    output = "67892억 원 매도\n8.5조 원 지원\n10674억 원 확정\n85000억 원"
    assert unsupported_numeric_claims(output, article, allow_converted_units=True) == []
    # 레터·팟캐스트는 2026-12-07 결정대로 표기 변경을 계속 반려한다.
    assert unsupported_numeric_claims("8.5조 원", article) == ["8.5:krw_jo"]


def test_compound_amount_still_rejects_wrong_scale():
    # 원문 2012조 2000억 원 = 20122000억 원. 자릿수를 하나 잃은 2012200억 원은 다른 값이다.
    article = "포괄적 성장 가치는 2012조 2000억 원이다."
    assert unsupported_numeric_claims("2012.2조 원", article, allow_converted_units=True) == []
    assert unsupported_numeric_claims("2012200억 원", article, allow_converted_units=True) == ["2012200:krw_eok"]


def test_amount_in_won_and_man_count_match():
    article = "협력사 1700억 원, 근로자 48만 명이 대상이다."
    assert unsupported_numeric_claims("170000000000원, 480000명", article, allow_converted_units=True) == []


def test_fraction_matches_percent():
    article = "올해 국민소득의 5분의 1 이상이 반도체 기업 영업이익이다."
    assert unsupported_numeric_claims("20퍼센트 이상", article, allow_converted_units=True) == []
    assert unsupported_numeric_claims("25%", article, allow_converted_units=True) == ["25:percent"]
    assert unsupported_numeric_claims("20퍼센트 이상", article) == ["20:percent"]


def test_none_phrase_matches_zero_count():
    article = "기소로 이어진 사건은 단 한 건도 없었다."
    assert unsupported_numeric_claims("기소 0건이에요.", article) == []
    assert unsupported_numeric_claims("기소 0명", article) == ["0:people"]
    assert unsupported_numeric_claims("기소 0건", "고소가 이어졌다.") == ["0:items"]


def test_equivalents_do_not_enter_guardrail_list():
    guard = build_numeric_guardrail("지원액은 8조 5000억 원이다.")
    assert "5000:krw_eok" in guard
    assert "8.5:krw_jo" not in guard


# ── 한글 수사·복합 금액 앞자리(2026-12-21 4포맷 진단) ──

def test_korean_numeral_in_source_matches_digit_output():
    article = "일본은행이 올해 세 차례 금리를 올렸다. 상위 10위 중 네 곳이 경기도였다."
    assert unsupported_numeric_claims("올해 3차례 인상했고 4곳이 경기도입니다.", article) == []


def test_korean_numeral_in_output_is_checked_against_source():
    article = "우에다 총재 취임 이후 금리를 올렸다."
    assert unsupported_numeric_claims("취임 이후 일곱 번째 인상입니다.", article) == ["7:count"]
    assert unsupported_numeric_claims("세 곳에서 열렸습니다.", "행사가 열렸다.") == ["3:items"]
    # 원문에 숫자로 있으면 통과
    assert unsupported_numeric_claims("일곱 번째 인상입니다.", "취임 이후 7번째 인상이다.") == []


def test_korean_numeral_idioms_and_lookalike_words_are_not_counts():
    article = "정부가 대책을 발표했다."
    for text in ("한 번 더 확인해야 합니다.", "두 번 다시 없을 기회입니다.", "세 건물이 들어섭니다.",
                 "세 회사가 참여했습니다.", "네 개발사가 손을 잡았습니다.", "새 매장을 열 곳을 찾고 있습니다."):
        assert unsupported_numeric_claims(text, article) == [], text


def test_leading_part_of_compound_amount_needs_approx_marker():
    article = "10월 말 예금은행의 원화예금 잔액은 2284조 6781억 원으로 집계됐다."
    assert unsupported_numeric_claims("예금 잔액은 약 2284조 원입니다.", article) == []
    assert unsupported_numeric_claims("예금 잔액은 2284조 원이 넘습니다.", article) == []
    assert unsupported_numeric_claims("예금 잔액은 2284조여 원입니다.", article) == []
    # 근삿값 표시 없이 잘라 쓰면 여전히 걸린다.
    assert unsupported_numeric_claims("예금 잔액은 2284조 원입니다.", article) == ["2284:krw_jo"]
    # 지어낸 앞자리는 근삿값 표시가 있어도 걸린다.
    assert unsupported_numeric_claims("예금 잔액은 약 2300조 원입니다.", article) == ["2300:krw_jo"]


def test_place_count_and_won_range_from_real_posts():
    # 12/18 최대주주 편: 원문 "최소 4곳" ↔ 출력 "이 네 곳", "4개 기업" — "곳"이 숫자 단위에 없어 원문을 못 읽었다.
    article = "최대주주가 바뀐 코스닥 상장사만 최소 4곳에 달하는 것으로 집계됐다."
    assert unsupported_numeric_claims("이 네 곳 주가는 내렸고 4개 기업 모두 하락했습니다.", article) == []
    assert unsupported_numeric_claims("5곳에서 나타났습니다.", article) == ["5:items"]
    # 12/18 은행 편: "2284조 원대"는 근삿값 표시다.
    article = "예금은행의 원화 예금 잔액은 2284조 6781억 원으로 집계됐다."
    assert unsupported_numeric_claims("은행 원화 예금은 2284조 원대입니다.", article) == []
