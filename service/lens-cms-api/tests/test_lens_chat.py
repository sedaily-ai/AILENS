"""AI LENS 대화 응답 단위·시나리오 테스트 (AWS·DB 미접속). 검색과 모델은 가짜로 바꿔 끼운다.

시나리오는 사용자가 실제로 겪는 대화 흐름이다: 첫 질문 → 이어 묻기 → 쉽게 풀어 달라기 → 근거 없는 질문 → 넓은 질문.

실행: cd service/lens-cms-api && python3 -m pytest tests/test_lens_chat.py -v
"""
from __future__ import annotations

import sys
import time
from pathlib import Path

_DIR = Path(__file__).resolve().parents[1]
if str(_DIR) not in sys.path:
    sys.path.insert(0, str(_DIR))

import lens_chat  # noqa: E402

FX = {"news_id": "fx", "title_ko": "원·달러 환율 22원 급등", "content_ko": "환율이 22.1원 오른 1344.4원에 마감했다. 외국인 매도가 겹쳤다.", "published_at": "2026-12-15T09:00:00+09:00", "original_link": "u-fx"}
RATE = {"news_id": "rate", "title_ko": "연준 금리 동결", "content_ko": "연준이 기준금리를 동결했다. 환율에도 영향을 줬다.", "published_at": "2026-12-14T09:00:00+09:00", "original_link": "u-rate"}


import pytest


@pytest.fixture(autouse=True)
def _fresh_caches():
    lens_chat._REPLY_CACHE = lens_chat.TTLCache(max_items=50, ttl_seconds=600)
    lens_chat._PLAN_CACHE = lens_chat.TTLCache(max_items=50, ttl_seconds=600)


def fake_search_factory(table):
    def fake(keyword, days=7, limit=10, title_only=False):
        return table.get(keyword, [])
    return fake


# ---- 키워드 ------------------------------------------------------------------

def test_keywords_strip_particles_and_drop_verb_endings():
    assert lens_chat.extract_keywords("환율이 왜 이렇게 올랐어요?") == ["환율"]
    assert lens_chat.extract_keywords("삼성전자는 요즘 어때?") == ["삼성전자"]


def test_followup_borrows_keywords_from_the_previous_user_question():
    hist = [{"role": "user", "content": "환율 왜 올랐어?"}, {"role": "assistant", "content": "…"}]
    assert "환율" in lens_chat.search_keywords("그럼 지난달이랑 비교하면?", hist)
    # 이어 묻는 말투가 아니고 키워드가 있으면 직전 질문을 섞지 않는다
    assert lens_chat.search_keywords("삼성전자 실적 알려줘", hist) == ["삼성전자", "실적"]


# ---- 응답 구성 ---------------------------------------------------------------

def test_parse_model_text_splits_answer_and_source_line():
    p = lens_chat.parse_model_text("답이에요.\n근거: 2, 1")
    assert p == {"text": "답이에요.", "used": [2, 1], "chips": []}
    assert lens_chat.parse_model_text("모르겠어요.\n근거: 없음")["used"] == []
    assert lens_chat.parse_model_text("근거 줄이 없는 답")["used"] == []


def test_reply_without_sources_discards_model_text():
    r = lens_chat.build_reply({"text": "기사에 없는 NCR 211.39% 이야기", "used": []}, [{"title": "A", "date": "", "note": "a", "link": ""}])
    assert r["evidence"] == [] and r["text"] == lens_chat.NO_EVIDENCE_TEXT and r["notice"] == lens_chat.NO_EVIDENCE_NOTICE
    assert r["chips"] == lens_chat.STARTER_CHIPS


def test_reply_flags_numbers_missing_from_cited_cards():
    ev = [{"title": "A", "date": "", "note": "환율 1,344.4원", "link": ""}]
    bad = lens_chat.build_reply({"text": "환율이 1,400원이에요", "used": [1]}, ev)
    assert bad["notice"] == lens_chat.NUMBER_UNVERIFIED_NOTICE
    ok = lens_chat.build_reply({"text": "환율이 1,344.4원이에요", "used": [1]}, ev)
    assert "notice" not in ok and ok["chips"] == lens_chat.FOLLOWUP_CHIPS


def test_history_and_prev_evidence_are_sanitized():
    h = lens_chat.clean_history([{"role": "user", "content": "가" * 900}, {"role": "system", "content": "x"}, "문자열"] + [{"role": "user", "content": "q"}] * 10)
    assert len(h) == lens_chat._MAX_HISTORY and all(m["role"] != "system" for m in h)
    assert len(lens_chat.clean_history([{"role": "user", "content": "가" * 900}])[0]["content"]) == lens_chat._HISTORY_CHARS
    assert lens_chat.clean_prev_evidence("x") == [] and len(lens_chat.clean_prev_evidence([{"title": f"t{i}"} for i in range(9)])) == 3


# ---- 대화 시나리오 -----------------------------------------------------------

def test_scenario_first_question_returns_cards(monkeypatch):
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": [FX, RATE]}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda prompt, hist, persona="default": "환율은 1344.4원에 마감했어요.\n근거: 1")
    r = lens_chat.generate_lens_reply("환율이 왜 이렇게 올랐어요?")
    assert [c["title"] for c in r["evidence"]] == ["원·달러 환율 22원 급등"] and "notice" not in r


def test_scenario_followup_keeps_context_and_reuses_previous_evidence(monkeypatch):
    seen = {}

    def fake_model(prompt, hist, persona="default"):
        seen["prompt"], seen["hist"] = prompt, hist
        return "쉽게 말하면 달러가 비싸졌다는 뜻이에요.\n근거: 1"

    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))  # 새로 검색해도 아무것도 안 나오는 상황
    monkeypatch.setattr(lens_chat, "_call_model", fake_model)
    hist = [{"role": "user", "content": "환율 왜 올랐어?"}, {"role": "assistant", "content": "환율은 1344.4원에 마감했어요."}]
    prev = [{"title": "원·달러 환율 22원 급등", "date": "12.15", "note": "환율이 1344.4원에 마감했다.", "link": "u-fx"}]
    r = lens_chat.generate_lens_reply("쉽게 풀어서 설명해줘", hist, prev)
    assert r["evidence"][0]["title"] == "원·달러 환율 22원 급등"  # 직전 근거로 이어 답함
    assert seen["hist"] == hist and "원·달러 환율 22원 급등" in seen["prompt"]


def test_scenario_followup_question_searches_with_previous_topic(monkeypatch):
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": [FX], "지난달": []}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "지난달 비교 수치는 기사에 없어요. 이번 마감은 1344.4원이에요.\n근거: 1")
    hist = [{"role": "user", "content": "환율 왜 올랐어?"}, {"role": "assistant", "content": "…"}]
    r = lens_chat.generate_lens_reply("그럼 지난달이랑 비교하면?", hist)
    assert r["evidence"] and "notice" not in r


def test_scenario_no_matching_article_never_calls_the_model(monkeypatch):
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda *a: (_ for _ in ()).throw(AssertionError("모델 호출 금지")))
    r = lens_chat.generate_lens_reply("이번 주말 전시 추천")
    assert r["evidence"] == [] and r["notice"] and r["chips"] == lens_chat.STARTER_CHIPS


def test_scenario_broad_question_uses_todays_articles(monkeypatch):
    calls = []

    def fake(keyword, days=7, limit=10, title_only=False):
        calls.append((keyword, days))
        return [FX, RATE]

    monkeypatch.setattr(lens_chat, "_search", fake)
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "오늘은 환율과 금리가 주요 뉴스예요.\n근거: 1, 2")
    r = lens_chat.generate_lens_reply("오늘 주요 뉴스 알려줘")
    assert calls == [(None, 1), (None, 3)] and len(r["evidence"]) == 2


def test_scenario_model_ignores_evidence_then_text_is_replaced(monkeypatch):
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"전시": [RATE]}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "연준 이야기를 드릴게요.\n근거: 없음")
    r = lens_chat.generate_lens_reply("이번 주말 전시 추천")
    assert r["text"] == lens_chat.NO_EVIDENCE_TEXT and r["evidence"] == []


def test_snippet_starts_near_the_first_keyword():
    body = "서론 " * 60 + "달러 환율이 1,344.4원에 마감했다. " + "뒷부분 " * 80
    snip = lens_chat.make_snippet(body, ["환율"])
    assert "1,344.4원" in snip and len(snip) <= lens_chat._SNIPPET_CHARS


def test_retrieve_ranks_articles_hit_by_more_keywords_first(monkeypatch):
    table = {"환율": [{**FX, "news_id": "a", "title_ko": "A"}, {**RATE, "news_id": "b", "title_ko": "B"}], "금리": [{**RATE, "news_id": "b", "title_ko": "B"}]}
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory(table))
    assert [e["title"] for e in lens_chat.retrieve_evidence("환율 금리")] == ["B", "A"]


def test_scenario_referential_followup_reuses_previous_evidence(monkeypatch):
    """'그 회사 직원 보수는?' 처럼 대상을 가리키는 말은 직전 근거와 직전 주제를 잇는다."""
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "직원 특별성과급은 1인당 평균 6억 원 안팎이래요.\n근거: 1")
    hist = [{"role": "user", "content": "삼성전자 요즘 어때?"}, {"role": "assistant", "content": "역대급 실적이에요."}]
    prev = [{"title": "삼성전자 성과급", "date": "12.15", "note": "직원 1인당 평균 6억 원 안팎의 성과급을 받는다.", "link": ""}]
    assert "삼성전자" in lens_chat.search_keywords("그 회사 직원 보수는 얼마야?", hist)
    assert lens_chat.generate_lens_reply("그 회사 직원 보수는 얼마야?", hist, prev)["evidence"]


def test_topic_survives_a_chain_of_followups():
    hist = [
        {"role": "user", "content": "환율 왜 올랐어?"}, {"role": "assistant", "content": "…"},
        {"role": "user", "content": "그럼 지난달이랑 비교하면?"}, {"role": "assistant", "content": "…"},
    ]
    assert "환율" in lens_chat.search_keywords("그럼 외국인 매도는?", hist)


def test_thanks_gets_a_friendly_reply_without_search_or_model(monkeypatch):
    monkeypatch.setattr(lens_chat, "_search", lambda *a, **k: (_ for _ in ()).throw(AssertionError("검색 금지")))
    monkeypatch.setattr(lens_chat, "_call_model", lambda *a: (_ for _ in ()).throw(AssertionError("모델 호출 금지")))
    r = lens_chat.generate_lens_reply("고마워")
    assert "notice" not in r and r["evidence"] == []


def test_title_match_outranks_body_only_match(monkeypatch):
    body_only = {**RATE, "news_id": "b", "title_ko": "다른 제목", "content_ko": "삼성전자 언급", "published_at": "2026-12-15T10:00:00"}
    title_hit = {**FX, "news_id": "t", "title_ko": "삼성전자 실적", "published_at": "2026-12-01T10:00:00"}
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"삼성전자": [body_only, title_hit]}))
    assert lens_chat.retrieve_evidence("삼성전자")[0]["title"] == "삼성전자 실적"


def test_planner_rescues_abstract_question_with_no_keyword_hits(monkeypatch):
    """'경기 막막' 같은 추상 질문은 규칙 검색에 안 걸려도, 검색어를 풀어쓴 재검색으로 근거를 찾는다."""
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"소비 위축": [FX], "경기 둔화": [RATE]}))
    monkeypatch.setattr(lens_chat, "_call_planner", lambda m, h: '{"queries": ["경기 둔화", "소비 위축", "고용"]}')
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "경기 둔화 흐름이 보도됐어요.\n근거: 1, 2")
    r = lens_chat.generate_lens_reply("요즘 경기 너무 안 좋아서 막막하네.")
    assert len(r["evidence"]) == 2


def test_planner_is_skipped_when_rule_search_is_enough(monkeypatch):
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": [FX, RATE]}))
    monkeypatch.setattr(lens_chat, "_call_planner", lambda m, h: (_ for _ in ()).throw(AssertionError("플래너 호출 금지")))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "답.\n근거: 1")
    assert lens_chat.generate_lens_reply("환율 알려줘")["evidence"]


def test_planner_failure_falls_back_to_no_evidence(monkeypatch):
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))
    monkeypatch.setattr(lens_chat, "_call_planner", lambda m, h: "JSON 아님")
    monkeypatch.setattr(lens_chat, "_call_model", lambda *a: (_ for _ in ()).throw(AssertionError("모델 호출 금지")))
    r = lens_chat.generate_lens_reply("요즘 경기 너무 안 좋아서 막막하네.")
    assert r["evidence"] == [] and r["notice"]


def test_plan_queries_is_bounded_and_cleaned(monkeypatch):
    monkeypatch.setattr(lens_chat, "_call_planner", lambda m, h: '{"queries": ["a", "환율", "환율", "금리", "물가", "고용", "성장률", 3]}')
    assert lens_chat.plan_queries("x", []) == ["환율", "금리", "물가", "고용"]


def test_expand_plan_adds_words_so_phrases_still_match_by_substring():
    out = lens_chat.expand_plan(["산업 성장", "소비 위축"])
    assert out[:2] == ["산업 성장", "소비 위축"] and "성장" in out and "위축" in out and len(out) <= lens_chat._MAX_PLAN_SEARCHES


def test_strip_article_numbers_in_both_word_orders():
    out = lens_chat.strip_article_numbers("3번 기사에 따르면, 기사 2번에서는")
    assert "번" not in out and out.count("해당 기사") == 2


def test_reply_strips_numbers_from_text():
    ev = [{"title": "A", "date": "", "note": "환율", "link": ""}]
    assert "1번 기사" not in lens_chat.build_reply({"text": "1번 기사에 따르면 환율이 올랐어요", "used": [1]}, ev)["text"]


def test_followup_may_repeat_numbers_already_in_previous_answer():
    ev = [{"title": "날짜 기사", "date": "12.15", "note": "환율이 올랐다", "link": ""}]
    parsed = {"text": "환율은 1344.4원이었어요", "used": [1]}
    assert lens_chat.build_reply(parsed, ev)["notice"] == lens_chat.NUMBER_UNVERIFIED_NOTICE
    assert "notice" not in lens_chat.build_reply(parsed, ev, context="앞서 환율은 1,344.4원에 마감했다고 했어요")


def test_prompt_gives_dates_as_spoken_form_not_parenthesized_tags():
    p = lens_chat.build_prompt("q", [{"title": "제목", "date": "12.15", "note": "요지", "link": ""}])
    assert "12월 15일 보도" in p and "(12.15)" not in p


def test_article_number_guard_covers_other_nouns_and_ordinals():
    out = lens_chat.strip_article_numbers("3번 보도(12월 14일)에서는, 보도 2번, 두 번째가 아닌 1번째 기사, 근거 4번")
    assert "번" not in out.replace("두 번째", "")
    assert lens_chat.strip_article_numbers("(기사 3)에 근거한 것이고") == "(해당 기사)에 근거한 것이고"
    assert lens_chat.strip_article_numbers("해당 기사 2번은 오르고 1번 기사가 내렸다") == "해당 해당 기사는 오르고 해당 기사가 내렸다"



def test_rebuttal_has_no_topic_keywords_so_it_borrows_the_previous_topic():
    q = "어? 저번 달 기사에서는 반대라고 했잖아. 말 바뀐 거 아니야?"
    assert lens_chat.extract_keywords(q) == []
    hist = [{"role": "user", "content": "환율 왜 올랐어?"}, {"role": "assistant", "content": "…"}]
    assert lens_chat.search_keywords(q, hist) == ["환율"]


def test_markdown_marks_are_stripped_from_the_reply():
    ev = [{"title": "A", "date": "", "note": "환율", "link": ""}]
    assert lens_chat.build_reply({"text": "**12월 15일 보도**에 따르면 `환율`이 올랐어요", "used": [1]}, ev)["text"] == "12월 15일 보도에 따르면 환율이 올랐어요"


def test_parse_reads_sources_and_next_questions_in_either_order():
    a = lens_chat.parse_model_text("본문이에요.\n\n근거: 1\n다음: 외국인은 왜 팔았어? | 수출업체엔 어떤 영향이야?")
    assert a["text"] == "본문이에요." and a["used"] == [1] and len(a["chips"]) == 2
    b = lens_chat.parse_model_text("본문이에요.\n다음: 질문 하나 더 | 질문 둘 더\n근거: 2")
    assert b["text"] == "본문이에요." and b["used"] == [2] and len(b["chips"]) == 2


def test_clean_chips_filters_bad_questions_and_fills_with_defaults():
    chips = lens_chat.clean_chips(["외국인은 왜 팔았어?", "내일 삼성전자 사도 돼?", "외국인은 왜 팔았어?", "ㅇ"], asked="환율 왜 올랐어?")
    labels = [c["label"] for c in chips]
    assert labels[0] == "외국인은 왜 팔았어?" and len(labels) == 2 and "사도 돼" not in " ".join(labels)
    assert lens_chat.clean_chips(["환율 왜 올랐어?", "환율 왜 올랐어?"], asked="환율 왜 올랐어?")[0]["label"] == lens_chat.FOLLOWUP_CHIPS[0]["label"]


def test_reply_uses_model_chips_when_valid_else_defaults():
    ev = [{"title": "A", "date": "", "note": "환율", "link": ""}]
    r = lens_chat.build_reply({"text": "답", "used": [1], "chips": ["외국인은 왜 팔았어?", "수출업체엔 어떤 영향이야?"]}, ev, asked="환율 왜 올랐어?")
    assert [c["label"] for c in r["chips"]] == ["외국인은 왜 팔았어?", "수출업체엔 어떤 영향이야?"]
    assert lens_chat.build_reply({"text": "답", "used": [1]}, ev)["chips"] == [{"label": c["label"], "next": "followup"} for c in lens_chat.FOLLOWUP_CHIPS]


def test_chips_skip_questions_already_asked_earlier_in_the_conversation():
    past = ["환율 왜 올랐어?", "외국인은 왜 주식을 팔았어?"]
    chips = lens_chat.clean_chips(["환율이 왜 이렇게 올랐어?", "외국인은 왜 팔았어?", "수출업체엔 어떤 영향이야?", "금리와는 어떤 관계야?"], past)
    assert [c["label"] for c in chips] == ["수출업체엔 어떤 영향이야?", "금리와는 어떤 관계야?"]


def test_similarity_does_not_merge_different_questions():
    assert not lens_chat._similar("수출업체엔 어떤 영향이야?", "외국인은 왜 주식을 팔았어?")


def test_parse_tolerates_markdown_noise_in_format_lines():
    p = lens_chat.parse_model_text("본문이에요.\n\n**근거:** 1, 2\n**다음 질문:** 외국인은 왜 팔았어? | 수출업체엔 어떤 영향이야?")
    assert p["text"] == "본문이에요." and p["used"] == [1, 2] and len(p["chips"]) == 2
    q = lens_chat.parse_model_text("본문이에요.\n- 근거: 없음")
    assert q["text"] == "본문이에요." and q["used"] == []


def test_chips_reject_broken_fragments_but_allow_any_tone():
    chips = lens_chat.clean_chips(["대는 왜 먼저 관망에 들어갔어?", "코픽스가 대출 금리에 어떻게 반영되나요?", "대출 한도 제한은 가계에 어떤 영향이야?"], "집값은 어떻게 돼?")
    assert [c["label"] for c in chips] == ["코픽스가 대출 금리에 어떻게 반영되나요?", "대출 한도 제한은 가계에 어떤 영향이야?"]


def test_persona_changes_only_style_layer():
    base = lens_chat.system_prompt()
    assert "해요체" in base and "[다음 질문 작성 규칙]" in base and "근거: 1, 3" in base
    lens_chat.PERSONAS["테스트"] = {"style": "- 차분한 합쇼체로 씁니다.", "chip_style": "- 질문도 합쇼체로 씁니다."}
    try:
        p = lens_chat.system_prompt("테스트")
        assert "합쇼체" in p and "해요체" not in p
        for rule in ["[기본 규칙]", "근거: 1, 3", "투자 판단을 유도하는 질문", "기사에 없는 수치"]:
            assert rule in p  # 사실·안전·형식 규칙은 모든 페르소나 공통
        assert lens_chat.system_prompt("없는 페르소나") == base
    finally:
        del lens_chat.PERSONAS["테스트"]


def _reset_caches():
    lens_chat._REPLY_CACHE = lens_chat.TTLCache(max_items=10, ttl_seconds=600)
    lens_chat._PLAN_CACHE = lens_chat.TTLCache(max_items=10, ttl_seconds=600)


def test_same_first_question_with_same_evidence_skips_the_model(monkeypatch):
    _reset_caches()
    calls = []
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": [FX]}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": calls.append(1) or "환율은 1344.4원이에요.\n근거: 1")
    a = lens_chat.generate_lens_reply("환율 왜 올랐어?")
    b = lens_chat.generate_lens_reply("환율 왜 올랐어 ?")
    assert a == b and len(calls) == 1


def test_new_article_changes_the_evidence_so_cache_does_not_serve_stale_answer(monkeypatch):
    _reset_caches()
    calls = []
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": calls.append(1) or "답.\n근거: 1")
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": [FX]}))
    lens_chat.generate_lens_reply("환율 왜 올랐어?")
    newer = {**FX, "news_id": "fx2", "title_ko": "환율 추가 급등", "published_at": "2026-12-16T09:00:00+09:00"}
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": [newer, FX]}))
    lens_chat.generate_lens_reply("환율 왜 올랐어?")
    assert len(calls) == 2


def test_followups_with_history_are_never_cached(monkeypatch):
    _reset_caches()
    calls = []
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": [FX]}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": calls.append(1) or "답.\n근거: 1")
    hist = [{"role": "user", "content": "환율 왜 올랐어?"}, {"role": "assistant", "content": "답"}]
    lens_chat.generate_lens_reply("환율 더 알려줘", hist)
    lens_chat.generate_lens_reply("환율 더 알려줘", hist)
    assert len(calls) == 2


def test_cached_reply_is_a_copy_so_callers_cannot_corrupt_it():
    c = lens_chat.TTLCache(max_items=2, ttl_seconds=60)
    c.set("k", {"evidence": [1]})
    got = c.get("k"); got["evidence"].append(2)
    assert c.get("k") == {"evidence": [1]}


def test_ttl_cache_expires_and_evicts_oldest():
    c = lens_chat.TTLCache(max_items=2, ttl_seconds=0.01)
    c.set("a", 1); time.sleep(0.03)
    assert c.get("a") is None
    c = lens_chat.TTLCache(max_items=2, ttl_seconds=60)
    c.set("a", 1); c.set("b", 2); c.set("c", 3)
    assert c.get("a") is None and c.get("c") == 3


def test_chips_drop_invisible_filler_characters():
    chips = lens_chat.clean_chips(["코픽스 상승이 주택 수요에 미치는 영향은?\u3164", "\u200b퇴직연금 중도인출이 늘어난 배경은?"], "x")
    assert [c["label"] for c in chips] == ["코픽스 상승이 주택 수요에 미치는 영향은?", "퇴직연금 중도인출이 늘어난 배경은?"]


def test_chips_never_come_back_empty_even_when_everything_was_already_asked():
    past = ["쉽게 풀어서 설명해줘", "배경을 더 알려줘", "이 내용이 생활에 어떤 영향을 줘?", "관련된 다른 기사도 찾아줘", "다른 주요 뉴스도 알려줘", "이 일의 앞으로 전망은 기사에 뭐라고 나와?"]
    chips = lens_chat.clean_chips([], past)
    assert len(chips) == 2 and all(c["label"] for c in chips)
    assert len(lens_chat.clean_chips([], ["쉽게 풀어서 설명해줘"])) == 2


def test_timeline_question_pulls_more_articles_over_two_weeks_in_date_order(monkeypatch):
    seen = {}
    old = {**RATE, "news_id": "old", "title_ko": "환율 1차 보도", "published_at": "2026-12-10T09:00:00", "content_ko": "환율 1327.7원"}
    mid = {**FX, "news_id": "mid", "published_at": "2026-12-12T09:00:00"}
    new = {**FX, "news_id": "new", "title_ko": "환율 22원 급등", "published_at": "2026-12-15T09:00:00"}

    def fake(keyword, days=7, limit=10, title_only=False):
        seen["days"] = days
        return [new, old, mid]

    monkeypatch.setattr(lens_chat, "_search", fake)
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "12월 10일부터 정리해요.\n근거: 1, 2, 3")
    r = lens_chat.generate_lens_reply("최근 환율 흐름을 날짜순으로 정리해줘")
    assert seen["days"] == 14 and [e["date"] for e in r["evidence"]] == ["12.10", "12.12", "12.15"]


def test_is_timeline_detects_flow_requests_only():
    assert lens_chat.is_timeline("환율 흐름을 날짜순으로 정리해줘") and not lens_chat.is_timeline("환율 왜 올랐어?")


def test_timeline_words_are_not_search_keywords():
    assert lens_chat.extract_keywords("최근 환율 흐름을 날짜순으로 정리해줘") == ["환율"]


def test_broad_today_question_widens_to_three_days_when_few_articles(monkeypatch):
    calls = []

    def fake(keyword, days=7, limit=10, title_only=False):
        calls.append(days)
        return [FX] if days == 1 else [FX, RATE, {**FX, "news_id": "x3", "title_ko": "세 번째"}]

    monkeypatch.setattr(lens_chat, "_search", fake)
    assert len(lens_chat.retrieve_evidence("오늘 주요 뉴스 알려줘")) == 3 and calls == [1, 3]


RATE2 = {**RATE, "news_id": "rate2", "title_ko": "금리 동결 이후 시장 전망"}


def _retry_setup(monkeypatch, second_reply, planner_queries='{"queries": ["환율"]}'):
    """첫 검색은 금리 기사만 주고(질문과 어긋남), 플래너 검색어 '환율'로는 환율 기사를 준다."""
    def fake_search(keyword, days=7, limit=10, title_only=False):
        return [FX] if keyword == "환율" else [RATE, RATE2]
    calls = {"model": 0, "planner": 0}
    replies = ["답이 없어요.\n근거: 없음", second_reply]

    def fake_model(p, h, persona="default"):
        calls["model"] += 1
        return replies[min(calls["model"] - 1, 1)]

    def fake_planner(m, h):
        calls["planner"] += 1
        return planner_queries

    monkeypatch.setattr(lens_chat, "_search", fake_search)
    monkeypatch.setattr(lens_chat, "_call_model", fake_model)
    monkeypatch.setattr(lens_chat, "_call_planner", fake_planner)
    return calls


def test_refusal_retries_once_with_planner_and_answers_from_new_candidates(monkeypatch):
    calls = _retry_setup(monkeypatch, "환율은 1344.4원에 마감했어요.\n근거: 1")
    r = lens_chat.generate_lens_reply("금리 얘기 말고 원화 가치가 왜 이래?")
    assert calls == {"model": 2, "planner": 1}
    assert r["evidence"] and "1344.4" in r["text"]


def test_refusal_is_kept_when_retry_finds_no_new_candidates(monkeypatch):
    calls = _retry_setup(monkeypatch, "x\n근거: 없음", planner_queries='{"queries": ["금리"]}')
    r = lens_chat.generate_lens_reply("금리 질문이야")
    assert calls["model"] == 1 and calls["planner"] == 1 and r["evidence"] == [] and r["text"] == lens_chat.NO_EVIDENCE_TEXT


def test_refusal_is_kept_when_second_answer_is_also_refusal(monkeypatch):
    calls = _retry_setup(monkeypatch, "역시 없어요.\n근거: 없음")
    r = lens_chat.generate_lens_reply("금리 얘기 말고 원화 가치가 왜 이래?")
    assert calls["model"] == 2 and r["evidence"] == []


def test_no_retry_after_planner_was_already_used(monkeypatch):
    calls = {"model": 0, "planner": 0}

    def fake_planner(m, h):
        calls["planner"] += 1
        return '{"queries": ["환율"]}'

    def fake_model(p, h, persona="default"):
        calls["model"] += 1
        return "없어요.\n근거: 없음"

    monkeypatch.setattr(lens_chat, "_search", lambda kw, days=7, limit=10: [])
    monkeypatch.setattr(lens_chat, "_call_planner", fake_planner)
    monkeypatch.setattr(lens_chat, "_call_model", fake_model)
    lens_chat.generate_lens_reply("경기가 안 좋아서 막막해")
    assert calls["model"] == 0 and calls["planner"] == 1


def test_title_matches_are_pulled_even_when_body_matches_fill_the_newest_ten(monkeypatch):
    body_noise = [{**RATE, "news_id": f"n{i}", "title_ko": f"무관 기사 {i}", "content_ko": "유가 언급", "published_at": "2026-12-16T09:00:00+09:00"} for i in range(10)]
    title_hit = {**FX, "news_id": "t1", "title_ko": "국제유가 급등", "content_ko": "유가가 올랐다", "published_at": "2026-12-12T09:00:00+09:00"}

    def fake(keyword, days=7, limit=10, title_only=False):
        return [title_hit] if title_only else body_noise

    monkeypatch.setattr(lens_chat, "_search", fake)
    out = lens_chat.retrieve_evidence("유가가 어떻게 움직이고 있어?")
    assert out and out[0]["title"] == "국제유가 급등"
