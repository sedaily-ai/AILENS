"""AI LENS 대화 응답 단위·시나리오 테스트 (AWS·DB 미접속). 검색과 모델은 가짜로 바꿔 끼운다.

시나리오는 사용자가 실제로 겪는 대화 흐름이다: 첫 질문 → 이어 묻기 → 쉽게 풀어 달라기 → 근거 없는 질문 → 넓은 질문.

실행: cd services/content-api && python3 -m pytest tests/test_lens_chat.py -v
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
    monkeypatch.setattr(lens_chat, "_call_planner", lambda m, h, prev=None: '{"queries": ["경기 둔화", "소비 위축", "고용"]}')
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
    monkeypatch.setattr(lens_chat, "_call_planner", lambda m, h, prev=None: '{"queries": ["a", "환율", "환율", "금리", "물가", "고용", "성장률", 3]}')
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

    def fake_planner(m, h, prev=None):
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

    def fake_planner(m, h, prev=None):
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


# ---- 당일 지면(cms_posts -> lens 발행 글) --------------------------------------
# 원천 기사 적재(articles)가 하루 늦게 들어오는 시간대에 '오늘' 질문이 어제 기사로 답하던 문제(2026-12-17 실측).
EDITION = [
    {
        "title": "미국·중국·EU 3대 시장 뚫은 테슬라, 한국은 규제에 막혀 실증만 반복",
        "date": "12.17",
        "note": "한국은 데이터·투자·규제에 막혀 자율주행이 실증 단계에 머물러 있고 현대차는 고속도로 완전 자율 차선 변경조차 불가능한 상황입니다.",
        "link": "u-edition-tesla",
    },
    {
        "title": "한은 세종 이전설, 신현송 총재가 공식 반대에 나선 배경",
        "date": "12.17",
        "note": "신 총재는 세종시 이전설에 대해 한국은행은 행정기관이 아니라고 공식 반대 입장을 밝혔습니다.",
        "link": "u-edition-bok",
    },
]


def test_short_date_matches_the_card_format():
    assert lens_chat._short_date("2026-12-17") == "12.17"
    assert lens_chat._short_date("2026-12-17T00:27:43+00:00") == "12.17"
    assert lens_chat._short_date("") == ""


def test_edition_text_collects_subtitle_and_letter_bullets():
    post = {
        "subtitle": "■EU 27개국 허가",
        "body_inline": {"lenses": [{"label": "레터", "bullets": ["첫째 사실", "둘째 사실"]}, {"label": "웹툰", "bullets": []}]},
    }
    assert lens_chat._edition_text(post) == "■EU 27개국 허가 첫째 사실 둘째 사실"


def test_edition_lookup_failure_is_not_fatal(monkeypatch):
    import types

    import sys

    fake = types.SimpleNamespace(list_published_posts=lambda *a, **k: (_ for _ in ()).throw(RuntimeError("db down")))
    monkeypatch.setitem(sys.modules, "cms_posts_repo", fake)
    lens_chat._EDITION_CACHE = lens_chat.TTLCache(max_items=4, ttl_seconds=60)
    assert lens_chat.edition_posts() == []


def test_edition_covers_real_posts_from_the_cms_repo(monkeypatch):
    import sys
    import types

    def fake_list(channel, date, limit=20):
        assert channel == "lens" and limit == lens_chat._EDITION_LIMIT
        return [{
            "headline": "미국·중국·EU 3대 시장 뚫은 테슬라, 한국은 규제에 막혀 실증만 반복",
            "subtitle": "韓은 규제 막혀 아직도 실증만",
            "publish_date": "2026-12-17",
            "published_at": "2026-12-17T00:13:28+00:00",
            "source_url": "https://www.sedaily.com/article/20127599",
            "body_inline": {"lenses": [{"label": "레터", "bullets": ["현대차는 고속도로 완전 자율 차선 변경조차 불가능합니다."]}]},
        }]

    monkeypatch.setitem(sys.modules, "cms_posts_repo", types.SimpleNamespace(list_published_posts=fake_list))
    lens_chat._EDITION_CACHE = lens_chat.TTLCache(max_items=4, ttl_seconds=60)
    out = lens_chat.edition_evidence(["현대차"])
    assert out == [{
        "title": "미국·중국·EU 3대 시장 뚫은 테슬라, 한국은 규제에 막혀 실증만 반복",
        "date": "12.17",
        "note": out[0]["note"],
        "link": "https://www.sedaily.com/article/20127599",
    }]
    assert "현대차" in out[0]["note"]


def test_scenario_today_question_answers_from_todays_edition(monkeypatch):
    """'오늘 중요한 것'은 오늘 지면을 먼저 쓴다 — 지면이 넉넉하면 어제 기사 풀은 뒤지지 않는다."""
    monkeypatch.setattr(lens_chat, "edition_evidence", lambda kws=None, date=None, diversify=False: EDITION)
    monkeypatch.setattr(lens_chat, "_search", lambda *a, **k: (_ for _ in ()).throw(AssertionError("지면이 넉넉하면 기사 조회 금지")))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "오늘 지면에서는 두 가지가 눈에 띄어요.\n근거: 1, 2")
    r = lens_chat.generate_lens_reply("오늘 중요한 것 2가지 알려줘")
    assert [c["title"] for c in r["evidence"]] == [e["title"] for e in EDITION]
    assert r["evidence"][0]["date"] == "12.17"


def test_scenario_today_keyword_question_prefers_todays_edition(monkeypatch):
    """'오늘 테슬라 자율주행 규제'는 기사 풀에 오늘 보도가 없어도 오늘 지면에서 근거를 찾는다."""
    monkeypatch.setattr(lens_chat, "edition_evidence", lambda kws=None, date=None, diversify=False: EDITION)
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "EU는 27개국 허가를 받았지만 한국은 실증 단계예요.\n근거: 1")
    r = lens_chat.generate_lens_reply("오늘 테슬라 자율주행 규제 어떻게 됐어?")
    assert r["evidence"] and r["evidence"][0]["link"] == "u-edition-tesla"


def test_scenario_followup_about_a_new_country_answers_from_todays_edition(monkeypatch):
    """이어 묻기('그럼 한국은? 현대차는?')가 직전 카드에 없던 사실을 오늘 지면에서 찾아 답한다."""
    monkeypatch.setattr(lens_chat, "edition_evidence", lambda kws=None, date=None, diversify=False: EDITION)
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))
    monkeypatch.setattr(lens_chat, "_call_planner", lambda m, h, prev=None: '{"queries": []}')
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "현대차는 고속도로 차선 변경도 아직이에요.\n근거: 2")
    hist = [
        {"role": "user", "content": "테슬라 EU 자율주행 규제 승인됐다던데?"},
        {"role": "assistant", "content": "EU가 테슬라 TAD를 27개국에서 허용했어요."},
    ]
    prev = [{"title": "테슬라 TAD EU 승인", "date": "12.15", "note": "EU 자동차기술위원회가 가결했다.", "link": "u-prev"}]
    r = lens_chat.generate_lens_reply("그럼 한국은 왜 안 되고 있다는 거야? 현대차는 지금 어디까지 됐어?", hist, prev)
    # 근거 후보는 직전 카드가 앞, 오늘 지면이 뒤에 붙고(로그 참조), 모델이 지면 카드를 인용해 답한다.
    assert [c["link"] for c in r["evidence"]] == ["u-edition-tesla"]
    assert "현대차" in r["text"]


def test_same_article_from_edition_and_articles_is_listed_once(monkeypatch):
    monkeypatch.setattr(
        lens_chat, "edition_evidence",
        lambda kws=None, date=None, diversify=False: [{"title": "지면 머리글", "date": "12.17", "note": "테슬라 자율주행", "link": "u-same"}],
    )
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({
        "테슬라": [{**FX, "news_id": "s", "title_ko": "원천 기사 제목", "content_ko": "테슬라 자율주행", "original_link": "u-same"}],
    }))
    out = lens_chat.retrieve_evidence("테슬라", limit=4)
    assert len(out) == 1 and out[0]["link"] == "u-same"


def test_followup_with_previous_cards_still_rewrites_when_fresh_is_thin(monkeypatch):
    """직전 카드가 있어도 새 검색이 얇으면 질문을 독립 검색어로 다시 써서 찾는다(직전 카드가 재검색을 가리지 않게)."""
    monkeypatch.setattr(lens_chat, "edition_evidence", lambda kws=None, date=None, diversify=False: [])
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))
    seen = {}

    def fake_model(prompt, hist, persona="default"):
        seen["prompt"] = prompt
        return "답이에요.\n근거: 1"

    monkeypatch.setattr(lens_chat, "_call_model", fake_model)
    calls = {"planner": 0}

    def fake_planner(message, hist, prev=None):
        calls["planner"] += 1
        seen["prev"] = prev
        return '{"queries": ["환율"]}'

    monkeypatch.setattr(lens_chat, "_call_planner", fake_planner)
    hist = [{"role": "user", "content": "환율 왜 올랐어?"}, {"role": "assistant", "content": "외국인 매도가 겹쳤어요."}]
    prev = [{"title": "원·달러 환율 22원 급등", "date": "12.15", "note": "환율이 1344.4원에 마감했다.", "link": "u-fx"}]
    r = lens_chat.generate_lens_reply("그럼 외국인은 계속 팔까?", hist, prev)
    assert calls["planner"] == 1 and r["evidence"][0]["link"] == "u-fx"  # 새 근거가 없으면 직전 카드로 답한다
    assert seen["prev"] and seen["prev"][0]["title"] == "원·달러 환율 22원 급등"  # 재작성 입력에 직전 근거 제목이 간다


def test_planner_is_not_called_when_evidence_is_already_full(monkeypatch):
    monkeypatch.setattr(lens_chat, "edition_evidence", lambda kws=None, date=None, diversify=False: [])
    many = [{**FX, "news_id": f"k{i}", "title_ko": f"환율 기사 {i}"} for i in range(6)]
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": many}))
    monkeypatch.setattr(lens_chat, "_call_planner", lambda *a, **k: (_ for _ in ()).throw(AssertionError("플래너 호출 금지")))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "답이에요.\n근거: 1")
    hist = [{"role": "user", "content": "환율 왜 올랐어?"}, {"role": "assistant", "content": "…"}]
    lens_chat.generate_lens_reply("쉽게 풀어서 설명해줘", hist)
    assert True


def test_timeline_question_does_not_mix_edition_posts(monkeypatch):
    monkeypatch.setattr(lens_chat, "edition_evidence", lambda kws=None, date=None, diversify=False: EDITION)
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": [FX]}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "답이에요.\n근거: 1")
    r = lens_chat.generate_lens_reply("환율 흐름을 날짜순으로 정리해줘")
    assert r["evidence"] and all(c["title"] != EDITION[0]["title"] for c in r["evidence"])


def test_system_prompt_asks_for_story_not_numbered_summary():
    prompt = lens_chat.system_prompt()
    assert "왜 중요한지" in prompt
    assert "'첫째, 둘째' 같은 번호는 붙이지 않습니다" in prompt
    assert "자연스러운 한 문장" in prompt


# ---- 지면 정렬·후보 다양성·키워드 순위 ------------------------------------------

def _repo_post(headline, category, section, order, bullets, link):
    return {
        "headline": headline, "subtitle": "", "publish_date": "2026-12-17",
        "published_at": "2026-12-17T00:00:00+00:00", "source_url": link, "display_order": order,
        "body_inline": {"lenses": [{"label": "레터", "bullets": bullets}], "category": category, "paper_section": section},
    }


def _use_repo(monkeypatch, posts):
    import sys
    import types

    monkeypatch.setitem(sys.modules, "cms_posts_repo", types.SimpleNamespace(list_published_posts=lambda *a, **k: posts))
    lens_chat._EDITION_CACHE = lens_chat.TTLCache(max_items=4, ttl_seconds=60)


def test_edition_puts_the_front_section_first(monkeypatch):
    """'전체' 면(1면 성격) 기사를 앞에 둔다 — 넓은 질문이 지면 맨 위 기사로 답하게."""
    posts = [
        _repo_post("시그널 두번째", "시그널", "시그널", 0, ["사실"], "u1"),
        _repo_post("1면 기사", "국제", "전체", 0, ["사실"], "u2"),
        _repo_post("산업 기사", "산업", "산업", 0, ["사실"], "u3"),
        _repo_post("1면 두번째", "금융", "전체", 1, ["사실"], "u4"),
    ]
    _use_repo(monkeypatch, posts)
    assert [e["title"] for e in lens_chat.edition_evidence()] == ["1면 기사", "1면 두번째", "시그널 두번째", "산업 기사"]


def test_edition_diversifies_categories_for_broad_questions(monkeypatch):
    """'오늘 중요한 것' 후보가 한 주제(같은 분류)로 몰리지 않게 분류별로 하나씩 앞에 놓는다."""
    posts = [
        _repo_post("제이시스메디칼 매각", "시그널", "전체", 0, ["사실"], "u1"),
        _repo_post("아키메드 제이시스메디칼", "시그널", "전체", 1, ["사실"], "u2"),
        _repo_post("한은 세종 이전", "금융", "전체", 2, ["사실"], "u3"),
        _repo_post("산업 기사", "산업", "산업", 0, ["사실"], "u4"),
    ]
    _use_repo(monkeypatch, posts)
    assert [e["title"] for e in lens_chat.edition_evidence(diversify=True)][:3] == [
        "제이시스메디칼 매각", "한은 세종 이전", "산업 기사"
    ]
    # 키워드 질문(기본값)은 다양성 필터 없이 지면 순서 그대로 — 두 번째 같은 분류 기사도 후보에 남는다
    assert [e["title"] for e in lens_chat.edition_evidence()][:2] == ["제이시스메디칼 매각", "아키메드 제이시스메디칼"]


def test_edition_hits_are_ranked_by_keyword_match_not_only_recency(monkeypatch):
    """흔한 낱말('규제')만 걸린 기사보다 제목까지 맞는 기사를 앞에 둔다(2026-12-17 실측: 테슬라 질문에 성장률 기사가 먼저)."""
    posts = [
        _repo_post("성장률 1.0%에서 마이너스로, 계단식 규제 해소", "산업", "산업", 0, ["규제가 민간 활력을 꺾는다"], "u1"),
        _repo_post("트럼프 반도체 수출 규제 강화", "국제", "전체", 0, ["수출 규제를 강화한다"], "u2"),
        _repo_post("테슬라, 한국은 규제에 막혀 실증만", "국제", "전체", 1, ["한국은 규제로 자율주행이 실증 단계다"], "u3"),
    ]
    _use_repo(monkeypatch, posts)
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))  # 원천 기사 쪽은 비어 있는 상황
    out = lens_chat.retrieve_evidence("오늘 테슬라 자율주행 규제 어떻게 됐어?", limit=4)
    assert [e["link"] for e in out] == ["u3", "u2", "u1"]  # 제목까지 맞은 기사 > 규제만 스친 기사


def test_broad_question_keeps_todays_edition_when_it_is_empty(monkeypatch):
    """지면 조회가 비어도(발행 전·장애) 기존 기사 검색으로 답한다 — 새 경로가 대화를 막지 않는다."""
    monkeypatch.setattr(lens_chat, "edition_evidence", lambda kws=None, date=None, diversify=False: [])
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default": "답.\n근거: 1")
    r = lens_chat.generate_lens_reply("오늘 주요 뉴스 알려줘")
    assert r["evidence"] == [] and r["notice"]


# ---- 대화방 사안 고정 근거(2026-12-21 라이브 점검: D램 방에 무관 기사가 근거로 들어감) ----
DRAM_CARD = {"title": "D램 평균판매가격 2.36달러", "date": "12.21", "note": "D램 평균판매가격이 내년 2.36달러에서 2030년 1.44달러로 떨어질 전망이다.", "link": "u-dram"}
CAR = {"news_id": "car", "title_ko": "자율주행 규제 완화", "content_ko": "자율주행 시범지구를 늘린다. 숫자는 3곳이다.", "published_at": "2026-12-21T09:00:00+09:00", "original_link": "u-car"}


def test_pinned_story_is_first_evidence_and_first_source(monkeypatch):
    monkeypatch.setattr(lens_chat, "edition_posts", lambda date=None: [])
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"숫자": [CAR], "중요": [CAR]}))
    seen = {}

    def fake_model(prompt, hist, persona="default", agent=False):
        seen["prompt"] = prompt
        return "핵심 숫자는 2.36달러예요.\n근거: 2, 1"

    monkeypatch.setattr(lens_chat, "_call_model", fake_model)
    r = lens_chat.generate_lens_reply("가장 중요한 숫자가 뭐예요?", pinned=DRAM_CARD)
    assert "[1]" in seen["prompt"] and seen["prompt"].index("D램") < seen["prompt"].index("자율주행")
    assert r["evidence"][0]["link"] == "u-dram"


def test_pinned_story_skips_agent_path(monkeypatch):
    monkeypatch.setattr(lens_chat, "edition_posts", lambda date=None: [])
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h, persona="default", agent=False: "2.36달러로 내려갈 전망이에요.\n근거: 1")
    called = {"n": 0}

    def gate():
        called["n"] += 1
        return True

    r = lens_chat.generate_lens_reply("앞으로 D램 가격 전망은 어때요?", pinned=DRAM_CARD, agent_gate=gate)
    assert called["n"] == 0 and r["evidence"][0]["link"] == "u-dram"


def test_story_evidence_falls_back_to_edition_title(monkeypatch):
    lens_chat._STORY_CACHE = lens_chat.TTLCache(max_items=8, ttl_seconds=60)
    monkeypatch.setattr(lens_chat, "edition_posts", lambda date=None: [{"title": "D램 평균판매가격 2.36달러", "date": "12.21", "text": "D램 가격이 떨어진다.", "link": "u-dram"}])
    card = lens_chat.story_evidence("", "D램 평균판매가격 2.36달러")
    assert card and card["link"] == "u-dram" and card["note"]
    assert lens_chat.story_evidence("", "") is None


@pytest.fixture()
def editor_chat(monkeypatch):
    calls = []
    monkeypatch.setattr(lens_chat, "edition_evidence", lambda *_, **__: [])
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({}))
    monkeypatch.setattr(lens_chat, "plan_queries", lambda *_: pytest.fail("editor talk must not call the planner"))
    monkeypatch.setattr(lens_chat.lens_agent, "wants_agent", lambda *_: pytest.fail("editor talk must skip agent routing"))

    def invoke(model_id, system, messages, max_tokens, **options):
        calls.append((messages, max_tokens, options["kind"]))
        return output[0]

    output = ["지원 한도는 40만 원이에요.\n근거: 1"]
    monkeypatch.setattr(lens_chat.lens_bedrock, "invoke", invoke)
    return calls, output


def test_editor_uses_only_question_keywords_and_skips_a_call_without_evidence(editor_chat, monkeypatch):
    calls, _ = editor_chat
    searched = []
    monkeypatch.setattr(lens_chat, "_search", lambda keyword, **_: searched.append(keyword) or [])
    history = [{"role": "user", "content": "이사비 알려줘"}, {"role": "assistant", "content": "이사비 답변"}]
    previous = [{"title": "이사비 지원", "date": "12.22", "note": "40만 원", "link": "old-link"}]
    question = "그럼 이사비 알려줘"
    reply = lens_chat.generate_lens_reply(
        question + " (준서 말투로 답해 주세요)", history, previous, editor_question=question,
    )
    assert "이사비" in searched and "준서" not in searched
    assert reply["notice"] == lens_chat.NO_EVIDENCE_NOTICE
    assert not calls and not reply["evidence"]


_SUPPORT = {"title": "청년 이사비 지원 모집", "date": "12.22", "note": "지원 한도는 40만 원이다. 신청 기간은 12월 22일부터다.", "link": "support-link"}


def test_editor_uses_one_generation_then_caches_the_answer(editor_chat):
    calls, _ = editor_chat
    question = "이사비 한도가 얼마예요?"
    message = question + " (준서 말투로 답해 주세요)"
    first = lens_chat.generate_lens_reply(message, pinned=_SUPPORT, editor_question=question)
    second = lens_chat.generate_lens_reply(message, pinned=_SUPPORT, editor_question=question)
    assert first == second and first["evidence"] == [_SUPPORT]
    assert len(calls) == 1
    messages, tokens, kind = calls[0]
    assert message in messages[-1]["content"] and kind == "editor-talk" and tokens == 350


@pytest.mark.parametrize(
    "model_text, result",
    [
        ("지원 한도는 10만 원이에요.\n근거: 1", "unverified"),
        ("지원 한도는 0만 원이에요.\n근거: 1", "unverified"),
        ("지원 한도는 100만 원이에요.\n근거: 없음", "uncited"),
        ("지원 한도는 100만 원이에요.\n근거: 1, 9", "uncited"),
        ("\n근거: 1", "uncited"),
        ("12월 22일부터 신청할 수 있어요.\n근거: 1", "grounded"),
    ],
)
def test_editor_checks_output_without_retry(editor_chat, model_text, result):
    calls, output = editor_chat
    output[0] = model_text
    question = "이사비 어떻게 돼요?"
    hist = [{"role": "user", "content": "지원 한도가 10만 원인가요?"}, {"role": "assistant", "content": "한도는 10만 원이에요."}]
    reply = lens_chat.generate_lens_reply(question, hist, pinned=_SUPPORT, editor_question=question)
    assert len(calls) == 1
    if result == "uncited":
        assert reply["text"] == lens_chat.NO_EVIDENCE_TEXT and not reply["evidence"]
    elif result == "unverified":
        assert "수치를 확인하기 어려워요" in reply["text"]
        assert reply["evidence"] == [_SUPPORT]
    else:
        assert reply["text"] == "12월 22일부터 신청할 수 있어요."
        assert reply["evidence"] == [_SUPPORT]


def test_editor_cache_does_not_share_answers_between_different_numbers(editor_chat):
    calls, _ = editor_chat
    for number in ["12.5", "125"]:
        question = f"이사비 {number}만 원이 맞아요?"
        lens_chat.generate_lens_reply(question, pinned=_SUPPORT, editor_question=question)
    assert len(calls) == 2


def test_editor_does_not_add_uncited_pinned_article(editor_chat, monkeypatch):
    calls, output = editor_chat
    output[0] = "환율은 1344.4원에 마감했어요.\n근거: 2"
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"환율": [FX]}))
    reply = lens_chat.generate_lens_reply("환율 알려줘", pinned=_SUPPORT, editor_question="환율 알려줘")
    assert len(calls) == 1
    assert [card["link"] for card in reply["evidence"]] == ["u-fx"]


def test_editor_omits_other_cities_when_a_question_names_one(editor_chat, monkeypatch):
    calls, _ = editor_chat
    home = dict(_SUPPORT, title="해온시 청년 이사비 지원 모집")
    other = dict(_SUPPORT, title="솔빛군 청년 이사비 80만 원", link="other-link")
    monkeypatch.setattr(lens_chat, "edition_evidence", lambda *_, **__: [home, other])
    question = "해온시 청년 이사비는 얼마예요?"
    reply = lens_chat.generate_lens_reply(question, editor_question=question)
    assert len(calls) == 1 and "솔빛군" not in calls[0][0][-1]["content"]
    assert reply["evidence"] == [home]

    question = "달온시 이사비는 얼마예요?"
    reply = lens_chat.generate_lens_reply(question, editor_question=question)
    assert len(calls) == 1 and not reply["evidence"]


@pytest.mark.parametrize("clause, kept", [
    ("80만 원이라는 금액은 확인되지 않아요.", True),
    ("80만 원이라는 금액은 신청하면 받을 수 있어요.", False),
    ("90만 원이라는 금액은 확인되지 않아요.", False),
    ("80만 원이라는 금액은 확인되지 않아요. 80만 원까지 신청할 수 있어요.", False),
])
def test_editor_can_correct_an_unverified_amount_mentioned_by_the_reader(editor_chat, clause, kept):
    calls, output = editor_chat
    output[0] = f"최대 40만 원이에요. {clause}\n근거: 1"
    question = "이사비 80만 원이 맞나요?"
    reply = lens_chat.generate_lens_reply(question, pinned=_SUPPORT, editor_question=question)
    assert len(calls) == 1
    assert (clause in reply["text"]) is kept


def test_story_text_reads_letter_body_before_the_poll():
    letter = {"label": "레터", "bullets": ["요약."], "paragraphs": ["첫 문단.", "◾ 전환 폭", "본문 끝 수치 42%.", "◾ 투표: 무엇이 중요합니까", "① 가 ② 나 ③ 다"]}
    toon = {"label": "웹툰", "bullets": ["펭귄 대사"]}
    text = lens_chat._story_text({"subtitle": "부제", "body_inline": {"lenses": [letter, toon]}})
    assert text == "부제 요약. 첫 문단. ◾ 전환 폭 본문 끝 수치 42%."
    assert "요약." in lens_chat._story_text({"subtitle": "부제", "body_inline": {"lenses": [{"label": "레터", "bullets": ["요약."]}]}})
