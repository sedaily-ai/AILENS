import content_style as cs
import letter_style as ls


def test_banned_and_internal_terms_apply_to_any_format():
    # 팟캐스트·영상 대본은 해요체 대화라 말투 검사는 없지만 공통 규칙은 적용된다.
    podcast = "같은 뉴스, 네 가지 시선. 이번 실적은 단순한 반등이 아니라 구조 변화인 셈이에요. 더 지켜봐야 해요."
    problems = cs.text_problems(podcast)
    assert any("금지 표현" in p and "더 지켜봐야" in p and "~인 셈" in p for p in problems)
    assert any("사진 설명·캡션" in p for p in cs.text_problems("이 사진 설명만으로는 알 수 없어요."))
    assert any("내부 용어" in p for p in cs.text_problems("팩트시트에 따르면 잔액은 줄었습니다."))
    assert cs.text_problems("잔액은 22조 원 줄었습니다.") == []


def test_quotes_are_exempt():
    assert cs.text_problems('메로트라 CEO는 "시장이 더 지켜봐야 한다"고 말했습니다.') == []


def test_exaggeration_only_when_source_did_not_use_it():
    # 12/19 마이크론 팟캐스트 "치솟" — 원문은 "급증했다"만 썼다.
    article = "영업이익률은 45%에서 82.9%로 급증했다."
    assert any("치솟" in p for p in cs.exaggeration_problems("이익률이 82.9%로 치솟았어요.", article))
    assert cs.exaggeration_problems("이익률이 82.9%로 급증했습니다.", article) == []
    # VI 기사처럼 원문이 시장 용어로 쓴 급등·급락은 허용
    vi = "단일가 매매는 종목이 급등하거나 급락할 때 발동된다."
    assert cs.exaggeration_problems("급등·급락 때 단일가 매매가 걸립니다.", vi) == []
    # 팩트시트에만 있는 과장어는 원문 근거가 아니다
    with_sheet = "잔액이 줄었다.\n\n---\n[공용 팩트시트]\n잔액 급감"
    assert cs.exaggeration_problems("잔액이 급감했습니다.", with_sheet) == []  # 급감은 목록 밖
    assert cs.exaggeration_problems("잔액이 폭락했습니다.", with_sheet)


def test_common_problems_combines_both():
    out = cs.common_problems("매출이 폭증한 셈입니다.", "매출이 늘었다.")
    assert len(out) == 2


def test_letter_subhead_in_handa_is_flagged():
    # 12/19 일본은행 재생성본 소제목
    raw = ("[제목] 일본은행이 기준금리를 1.5%로 올렸습니다\n[리드] 일본은행이 18일 금리를 올렸습니다.\n\n"
           "◾ 31년 만의 금리에도 시장은 잠잠했다\n본문입니다.\n\n◾ 금리 차가 남은 이유입니다\n본문입니다.\n")
    assert any("소제목 한다체" in p for p in ls.style_problems(raw))
    ok = raw.replace("잠잠했다", "잠잠했습니다")
    assert not any("소제목 한다체" in p for p in ls.style_problems(ok))
    # 명사로 끝나는 소제목·"~니다"는 통과
    assert ls.style_problems("[리드] 리드입니다.\n\n◾ 금리 차 250~275bp\n본문입니다.\n") == []
