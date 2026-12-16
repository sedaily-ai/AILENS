"""AI LENS 대화 응답 구성 단위 테스트 (AWS·DB 미접속).

실행: cd service/lens-cms-api && python3 -m pytest tests/test_lens_chat.py -v
"""
from __future__ import annotations

import sys
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

import lens_chat  # noqa: E402

EV = [
    {"title": "A", "date": "12.15", "note": "a", "link": "u1"},
    {"title": "B", "date": "12.09", "note": "b", "link": "u2"},
]


def test_parse_json_extracts_text_and_used():
    p = lens_chat.parse_model_json('설명 {"text": "답이에요", "used": [2, 1]} 끝')
    assert p == {"text": "답이에요", "used": [2, 1]}


def test_parse_falls_back_to_raw_text_without_evidence():
    p = lens_chat.parse_model_json("JSON 아님")
    assert p == {"text": "JSON 아님", "used": []}


def test_reply_only_carries_cards_the_model_used_and_ignores_out_of_range():
    r = lens_chat.build_reply({"text": "t", "used": [2, 2, 9, 0]}, EV)
    assert [c["title"] for c in r["evidence"]] == ["B"]
    assert "notice" not in r


def test_reply_without_used_flags_missing_evidence():
    r = lens_chat.build_reply({"text": "t", "used": []}, EV)
    assert r["evidence"] == [] and r["notice"] == lens_chat.NO_EVIDENCE_NOTICE


def test_no_evidence_skips_the_model(monkeypatch):
    monkeypatch.setattr(lens_chat, "retrieve_evidence", lambda m: [])
    monkeypatch.setattr(lens_chat, "_call_model", lambda *a: (_ for _ in ()).throw(AssertionError("모델 호출 금지")))
    r = lens_chat.generate_lens_reply("전세대출 금리")
    assert r["evidence"] == [] and r["notice"]


def test_to_evidence_formats_date_and_trims_note():
    e = lens_chat.to_evidence({"title_ko": "제목", "published_at": "2026-12-15T09:00:00+09:00", "content_ko": "가 " * 400, "original_link": "x"})
    assert e["date"] == "12.15" and len(e["note"]) <= lens_chat._SNIPPET_CHARS and e["link"] == "x"


def test_snippet_starts_near_the_first_keyword():
    body = "서론 " * 60 + "달러 환율이 1,344.4원에 마감했다. " + "뒷부분 " * 80
    snip = lens_chat.make_snippet(body, ["환율"])
    assert "1,344.4원" in snip and len(snip) <= lens_chat._SNIPPET_CHARS


def test_retrieve_ranks_articles_hit_by_more_keywords_first(monkeypatch):
    def fake_search(kw):
        return {
            "환율": [{"news_id": "a", "title_ko": "A", "content_ko": "환율", "published_at": "2026-12-01T00:00:00"}, {"news_id": "b", "title_ko": "B", "content_ko": "환율 금리", "published_at": "2026-11-30T00:00:00"}],
            "금리": [{"news_id": "b", "title_ko": "B", "content_ko": "환율 금리", "published_at": "2026-11-30T00:00:00"}],
        }[kw]
    monkeypatch.setattr(lens_chat, "_search", fake_search)
    out = lens_chat.retrieve_evidence("환율 금리")
    assert [e["title"] for e in out] == ["B", "A"]
