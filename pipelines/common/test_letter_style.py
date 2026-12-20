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
    long = " ".join(["삼성전자가 텍사스 투자 규모를 크게 늘리겠다고 밝혔다."] * 6)
    assert not ls.is_brief_article(long)
