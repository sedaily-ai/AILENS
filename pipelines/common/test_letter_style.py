import letter_style as ls

# 2026-12-20 레터 점검 보고서의 삼성 편 Before(옛 프롬프트 출력 형식 그대로).
BEFORE = """[제목] 삼성 181조 텍사스 투자, D램은 국내·로직은 미국이라는 분업의 조건

[리드] 삼성전자 미국 투자 소식 접하셨나요? 텍사스 투자 규모가 기존 계획보다 세 배 가까이 커졌어요. 공장 하나를 더 짓는 수준이 아니라 생산 체제 자체를 다시 짜는 결정이라 눈여겨볼 만해요. 어떤 공정이 들어서는지, 왜 지금인지 짚어봤어요.

◾ 📰 소식: 삼성전자가 텍사스에서 뭘 하겠다는 건가요
삼성오스틴세미컨덕터가 투자 규모를 최대 1330억 달러로 확대한다고 16일(현지 시간) 밝혔어요.

◾ 🔍 실체: 새 공장에는 뭘 넣나요
국내에서 D램을 만들고 미국에서 로직반도체와 패키징을 맡는 분업 구조가 완성되는 셈이에요.

◾ 🗳️ 투표: 상호금융권 수신 감소 소식, 어떻게 느껴지세요?

-- 자료: 서울경제신문(2026년 12월 18일), 기사

[핵심 요약]
- 서울경제에 따르면 삼성전자는 텍사스 투자 규모를 최대 1330억 달러로 확대했습니다.
"""

# 새 기준선 형식(습니다체, 내용 소제목, 투표 3개, 덱 한 문장).
AFTER = """[제목] 추가 투자금 가운데 D램 라인에 쓰는 돈은 없습니다

[리드] 12월 16일(현지 시간) 삼성오스틴세미컨덕터가 텍사스 투자 규모를 370억 달러에서 최대 1330억 달러로 늘리겠다고 밝혔습니다. 추가 투자금 가운데 D램 생산라인을 짓는 돈은 없습니다.

◾ 돈이 간 곳은 두 군데입니다
750억 달러는 테일러에 반도체 팹 3기를 새로 짓는 데 들어갑니다. 210억 달러는 설비 고도화에 씁니다.

◾ 완공 시점은 공개되지 않았습니다
새로 짓는 3~5공장과 패키징 공장의 착공 시점은 공개되지 않았습니다. 전영현 부회장은 "새로운 장을 열게 됐다"고 말했어요.

◾ 투표: 이 분업 구조에서 먼저 확인할 것은
① 착공 시점 ② 고객사 확보 ③ 보조금 협약

-- 자료: 서울경제신문(2026년 12월 18일), 기사

[핵심 요약]
- 삼성이 텍사스 투자를 1330억 달러로 늘렸지만 D램 라인은 한국에 남았습니다.
"""


def test_before_sample_is_rejected_for_each_known_pattern():
    problems = " / ".join(ls.style_problems(BEFORE))
    assert "금지 표현" in problems
    assert "짚어봤" in problems and "눈여겨볼" in problems and "인 셈" in problems and "질문형 도입" in problems
    assert "해요체 종결" in problems
    assert "리드 첫 문장이 질문" in problems
    assert "투표 선택지 0개" in problems
    assert "소제목에 고정 라벨·이모지" in problems


def test_after_sample_passes_and_quoted_haeyo_is_allowed():
    # 직접인용 안의 "~했어요"는 원문 말투라 허용(인용 밖 해요체만 잡는다). 위 AFTER 의 "말했어요."는 인용 밖이라 걸려야 한다.
    assert any("해요체" in p for p in ls.style_problems(AFTER))
    fixed = AFTER.replace("말했어요.", "말했습니다.")
    assert ls.style_problems(fixed) == []


def test_vote_count_reads_choices_on_next_line_or_same_line():
    assert ls.vote_choice_count(AFTER) == 3
    assert ls.vote_choice_count("◾ 투표: 질문 ① 가 ② 나\n본문") == 2
    assert ls.vote_choice_count("◾ 소제목\n본문") is None


def test_review_flags_superlatives_outside_quotes():
    assert ls.review_flags("[리드] 창립 76년 만의 첫 투표입니다. 분업 체계가 처음으로 완성됩니다.") != []
    assert ls.review_flags('[리드] 그는 "처음 있는 일"이라고 말했습니다.') == []


def test_brief_article_detection():
    caption = ("17일 서울 중구 한국은행 본점 로비에서 정부의 지방 이전 움직임에 반발한 한은 직원 200여 명이 구호를 외치고 있다. "
               "한은 노조는 더불어민주당 지도부와의 면담을 요구하는 한편 파업에 착수하기 위한 찬반투표도 추진하기로 했다.")
    assert ls.article_sentence_count(caption) == 2
    assert ls.is_brief_article(caption)
    long = " ".join(["삼성전자가 텍사스 투자 규모를 크게 늘리겠다고 밝혔다."] * 15)
    assert not ls.is_brief_article(long)


def _lead_letter(lead: str, body: str = "본문입니다.") -> str:
    return f"[제목] 제목입니다\n\n[리드] {lead}\n\n◾ 내용 소제목입니다\n{body}\n"


def test_added_banned_patterns():
    # A를 넘어 B로 — 허수아비 대비
    p = ls.style_problems(_lead_letter("K브랜드는 1조 원 규모입니다.", "K브랜드는 상품 수출을 넘어 해외 직진출로 움직입니다."))
    assert any("A를 넘어 B로" in x for x in p)
    # 수치 돌파("넘어섰습니다")는 대비 구문이 아니다
    assert ls.style_problems(_lead_letter("수출액은 100억 달러를 넘어섰습니다.")) == []
    # 더 지켜봐야 — 조건 블록 상투구
    assert any("더 지켜봐야" in x for x in ls.style_problems(_lead_letter("잔액은 22조 원 줄었습니다.", "얼마나 버틸지는 더 지켜봐야 합니다.")))
    # 적 있나요 — 질문형 도입 상투구(리드 질문 검사와 별개로 금지 표현으로도 잡힌다)
    p = ls.style_problems(_lead_letter("적금 만기 보고 시중은행으로 갈아탄 적 있나요? 잔액은 22조 원 줄었습니다."))
    assert any("질문형 도입" in x for x in p) and any("리드 첫 문장이 질문" in x for x in p)


def test_haeyo_exceptions_include_soyo():
    assert ls.style_problems(_lead_letter("공사에는 최소 8년이 소요.", "착공까지 기간이 소요.")) == []
    assert any("해요체" in x for x in ls.style_problems(_lead_letter("잔액이 줄었어요.")))


def test_old_label_boundary_matches_korean_label_forms():
    for head in ("◾ 📰 소식: 무슨 일인가요", "◾ 숫자 — 얼마인가요", "◾ 💡 한 가지만 기억한다면", "◾ ✍️ 에디터 노트", "◾ 실체"):
        assert any("고정 라벨" in x for x in ls.style_problems(f"[리드] 리드입니다.\n\n{head}\n본문입니다.\n")), head
    # 라벨 낱말로 시작하는 내용 소제목은 통과
    for head in ("◾ 숫자로 본 수신 이동", "◾ 소식통이 전한 착공 일정", "◾ 실체는 패키징 공장입니다"):
        assert ls.style_problems(f"[리드] 리드입니다.\n\n{head}\n본문입니다.\n") == [], head


def test_golden_run_findings_2026_12_20():
    # 한다체 섞임(02 명동 생성본)
    assert any("한다체" in x for x in ls.style_problems(_lead_letter("임동하 씨는 러닝화를 샀다.", "외국인 비중이 절반을 넘었다. 수요도 늘었다.")))
    # "뒤바뀐 셈입니다"(04 은행 생성본) — 앞 글자와 상관없이 잡는다
    assert any("인 셈" in x for x in ls.style_problems(_lead_letter("잔액은 22조 원 줄었습니다.", "방향이 뒤바뀐 셈입니다.")))
    # 블록 이름 소제목
    assert any("블록 이름" in x for x in ls.style_problems("[리드] 리드입니다.\n\n◾ 조건\n본문입니다.\n\n◾ 오늘의 판단 기준\n본문입니다.\n"))
    # 라벨 낱말이 중간에 오는 내용 소제목은 오탐하지 않는다
    assert ls.style_problems("[리드] 리드입니다.\n\n◾ 전망과 숫자 사이의 간격\n본문입니다.\n") == []
    # 제목 아래 덱 줄
    assert any("[제목]이 두 줄" in x for x in ls.style_problems("[제목] 제목입니다\n덱 한 줄입니다\n\n[리드] 리드입니다.\n"))
    # 내부 용어 노출
    assert any("내부 용어" in x for x in ls.style_problems(_lead_letter("잔액은 줄었습니다.", "고객사 규모는 원문에 나오지 않습니다.")))


def test_real_run_findings_2026_12_20_four_letters():
    """12/19 A1 4편(추경·마이크론·일본은행·고려대) v17 재생성 점검에서 나온 것."""
    # 1) 사진 설명 기사 — 문장은 4개라 문장 수로는 통과했지만 107자. 글자 수 하한으로 거른다.
    korea_univ = ("18일 서울 성북구 고려대 중앙광장에서 학생총회가 열렸다. "
                  "학생들은 '압제를 불살라라'라고 적힌 손팻말을 들어 보였다. "
                  "조희대 대법원장 탄핵소추를 계기로 사법부 독립 훼손에 반대하는 서명운동이 대학가에서 이어지고 있다. "
                  "학생총회 등 집단행동도 대학가로 확산되고 있다.")
    assert ls.article_sentence_count(korea_univ) > ls.BRIEF_MAX_SENTENCES
    assert ls.article_char_count(korea_univ) < ls.BRIEF_MIN_CHARS
    assert ls.is_brief_article(korea_univ)
    # 생성 결과에 원문 형식(사진 설명·캡션)이 드러나면 걸린다.
    for body in ("구체적 쟁점은 이 사진 설명만으로는 확인할 수 없습니다.", "사진 캡션에는 참여 인원이 없습니다.", "캡션만으로는 알 수 없습니다."):
        assert any("사진 설명·캡션" in x for x in ls.style_problems(_lead_letter("학생총회가 열렸습니다.", body))), body
    # 캡션과 무관한 "사진"은 통과
    assert ls.style_problems(_lead_letter("학생총회가 열렸습니다.", "현장 사진은 공개됐습니다.")) == []

    # 2) 투표 질문의 해요체 — 물음표 없이 줄이 끝나도, 물음표로 끝나도 걸린다.
    for q in ("마이크론의 내년 HBM 완판 발표를 보고 어떻게 느끼셨나요",
              "다음 엔화 흐름에 더 영향을 줄 변수는 무엇일까요",
              "다음 엔화 흐름에 더 영향을 줄 변수는 무엇일까요?"):
        letter = _lead_letter("리드입니다.") + f"\n◾ 투표: {q}\n① 가 ② 나 ③ 다\n"
        assert any("해요체" in x for x in ls.style_problems(letter)), q
    # 습니다체 투표 질문과 명사 종결 소제목("~수요", "~주요")은 통과
    ok = _lead_letter("리드입니다.") + "\n◾ 투표: 내년 추경 편성, 어떻게 보십니까\n① 가 ② 나 ③ 다\n◾ 줄어든 메모리 수요\n본문입니다.\n"
    assert ls.style_problems(ok) == []


def test_content_subhead_starting_with_label_word_is_not_a_label():
    assert ls.style_problems("[리드] 리드입니다.\n\n◾ 숫자 하나로 보는 판단 기준\n본문입니다.\n") == []
    for head in ("◾ 숫자: 22조", "◾ 📊 숫자 — 22조", "◾ 숫자", "◾ 소식:"):
        assert any("고정 라벨" in x for x in ls.style_problems(f"[리드] 리드입니다.\n\n{head}\n본문입니다.\n")), head


def test_missing_information_is_not_a_chapter():
    for title in ("아직 확인되지 않은 것들", "아직 확정되지 않은 규모와 대책"):
        assert any("고정 라벨" in p for p in ls.style_problems("◾ " + title))
    assert not any("고정 라벨" in p for p in ls.style_problems("◾ 국무조정실이 부인한 두 가지"))


def test_source_without_personal_byline():
    source = "[원문 제목] [단독]기사"
    raw = "[리드] 서울경제가 단독 보도했습니다.\n◾ 투표: 질문\n① 가 ② 나 ③ 다"
    assert ls.attribution_problems(raw, source) == []
    assert len(ls.attribution_problems("서울경제 김태호 기자의 보도입니다.", source)) == 3
    named = raw.replace("서울경제가", "서울경제 김태호·김지영 기자가")
    assert len(ls.attribution_problems(named, source)) == 1
    assert ls.attribution_problems("◾ 투표: 질문\n① 가 ② 나 ③ 다", "본문") == []
