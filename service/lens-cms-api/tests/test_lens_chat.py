"""AI LENS 대화 응답 단위·시나리오 테스트 (AWS·DB 미접속). 검색과 모델은 가짜로 바꿔 끼운다.

시나리오는 사용자가 실제로 겪는 대화 흐름이다: 첫 질문 → 이어 묻기 → 쉽게 풀어 달라기 → 근거 없는 질문 → 넓은 질문.

실행: cd service/lens-cms-api && python3 -m pytest tests/test_lens_chat.py -v
"""
from __future__ import annotations

import sys
from pathlib import Path

_DIR = Path(__file__).resolve().parents[1]
if str(_DIR) not in sys.path:
    sys.path.insert(0, str(_DIR))

import lens_chat  # noqa: E402

FX = {"news_id": "fx", "title_ko": "원·달러 환율 22원 급등", "content_ko": "환율이 22.1원 오른 1344.4원에 마감했다. 외국인 매도가 겹쳤다.", "published_at": "2026-12-15T09:00:00+09:00", "original_link": "u-fx"}
RATE = {"news_id": "rate", "title_ko": "연준 금리 동결", "content_ko": "연준이 기준금리를 동결했다. 환율에도 영향을 줬다.", "published_at": "2026-12-14T09:00:00+09:00", "original_link": "u-rate"}


def fake_search_factory(table):
    def fake(keyword, days=7, limit=10):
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
    assert p == {"text": "답이에요.", "used": [2, 1]}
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
    monkeypatch.setattr(lens_chat, "_call_model", lambda prompt, hist: "환율은 1344.4원에 마감했어요.\n근거: 1")
    r = lens_chat.generate_lens_reply("환율이 왜 이렇게 올랐어요?")
    assert [c["title"] for c in r["evidence"]] == ["원·달러 환율 22원 급등"] and "notice" not in r


def test_scenario_followup_keeps_context_and_reuses_previous_evidence(monkeypatch):
    seen = {}

    def fake_model(prompt, hist):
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
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h: "지난달 비교 수치는 기사에 없어요. 이번 마감은 1344.4원이에요.\n근거: 1")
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

    def fake(keyword, days=7, limit=10):
        calls.append((keyword, days))
        return [FX, RATE]

    monkeypatch.setattr(lens_chat, "_search", fake)
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h: "오늘은 환율과 금리가 주요 뉴스예요.\n근거: 1, 2")
    r = lens_chat.generate_lens_reply("오늘 주요 뉴스 알려줘")
    assert calls == [(None, 1)] and len(r["evidence"]) == 2


def test_scenario_model_ignores_evidence_then_text_is_replaced(monkeypatch):
    monkeypatch.setattr(lens_chat, "_search", fake_search_factory({"전시": [RATE]}))
    monkeypatch.setattr(lens_chat, "_call_model", lambda p, h: "연준 이야기를 드릴게요.\n근거: 없음")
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
