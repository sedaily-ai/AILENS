"""숫자 검증(Fact Gate) 단위 테스트 (AWS·DB 미접속).

실행: cd service/lens-cms-api && python3 -m pytest tests/test_fact_gate.py -v
"""
from __future__ import annotations

import sys
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

import fact_gate, lens_chat, lens_report  # noqa: E402

EV = [{"title": "미국 금리 동결, 달러 강세", "date": "12.15", "note": "달러 1,344.4원 마감, 상승률 0.8%", "link": ""}]


def test_significant_numbers_skip_small_integers():
    assert fact_gate.significant_numbers("2가지 12월 1,344.4원 0.8% 5%") == ["1344.4", "0.8", "5"]


def test_supported_when_numbers_are_in_evidence_even_with_commas():
    assert fact_gate.numbers_supported("달러는 1344.4원에 마감했다", EV)
    assert fact_gate.numbers_supported("상승률은 0.8%였다", EV)


def test_unsupported_when_number_is_invented():
    assert not fact_gate.numbers_supported("달러는 1,400원까지 올랐다", EV)


def test_text_without_numbers_passes():
    assert fact_gate.numbers_supported("금리가 동결됐다", EV)


def test_report_line_with_invented_number_is_flagged_unverified():
    doc = {"sections": [{"heading": "1.", "lines": [{"text": "달러는 1,400원이다", "refs": [1]}, {"text": "달러는 1,344.4원이다", "refs": [1]}]}]}
    lines = lens_report.sanitize_doc(doc, EV)["sections"][0]["lines"]
    assert lines[0].get("unverified") is True
    assert "unverified" not in lines[1]


def test_chat_reply_warns_when_answer_number_is_not_in_cited_cards():
    r = lens_chat.build_reply({"text": "달러가 1,400원을 넘었어요", "used": [1]}, EV)
    assert r["notice"] == lens_chat.NUMBER_UNVERIFIED_NOTICE
    ok = lens_chat.build_reply({"text": "달러가 1,344.4원에 마감했어요", "used": [1]}, EV)
    assert "notice" not in ok


def test_year_notation_is_not_a_checked_number():
    assert fact_gate.significant_numbers("2026년 12월 15일 보도") == []


def test_evidence_date_counts_as_support_for_date_notation():
    ev = [{"title": "환율", "date": "12.15", "note": "환율이 올랐다"}]
    assert fact_gate.numbers_supported("12.15 보도에서 환율이 올랐어요", ev)


def test_user_claimed_number_is_exempt_only_in_a_sentence_that_denies_it():
    ev = [{"title": "환율", "date": "12.15", "note": "환율이 1344.4원에 마감했다"}]
    user = "환율이 1,400원을 넘었다던데 맞아?"
    deny = "1400원을 넘었다는 내용은 기사에서 확인되지 않습니다. 환율은 1344.4원에 마감했어요."
    assert fact_gate.numbers_supported(deny, ev, user_text=user)
    agree = "네, 환율이 1400원을 넘었어요."
    assert not fact_gate.numbers_supported(agree, ev, user_text=user)
    assert not fact_gate.numbers_supported(deny, ev)  # 사용자 말을 모르면 기존대로 걸러냄
