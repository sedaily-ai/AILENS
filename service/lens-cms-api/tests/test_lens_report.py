"""AI LENS 보고서 초안 정리 단위 테스트 (AWS 미접속).

실행: cd service/lens-cms-api && python3 -m pytest tests/test_lens_report.py -v
"""
from __future__ import annotations

import sys
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

import lens_report  # noqa: E402

EV = [{"title": "A", "date": "12.15", "note": "a", "link": ""}, {"title": "B", "date": "12.09", "note": "b", "link": ""}]


def test_clean_evidence_drops_malformed_and_caps_count():
    raw = [{"title": "ok"}, {"note": "제목 없음"}, "문자열", {"title": "  "}] + [{"title": f"t{i}"} for i in range(20)]
    out = lens_report.clean_evidence(raw)
    assert out[0]["title"] == "ok" and len(out) <= lens_report.MAX_EVIDENCE
    assert lens_report.clean_evidence("nope") == []


def test_sanitize_removes_out_of_range_refs_but_keeps_the_line():
    doc = {"title": "T", "sections": [{"heading": "1.", "lines": [{"text": "사실", "refs": [1, 9, "x", 1]}, {"text": "해석", "refs": []}]}]}
    out = lens_report.sanitize_doc(doc, EV)
    lines = out["sections"][0]["lines"]
    assert lines[0]["refs"] == [1] and lines[1]["refs"] == []
    assert out["sources"] == EV


def test_sanitize_rejects_unusable_output():
    assert lens_report.sanitize_doc({"sections": []}, EV) is None
    assert lens_report.sanitize_doc("문자열", EV) is None
    assert lens_report.sanitize_doc({"sections": [{"heading": "h", "lines": [{"text": " ", "refs": [1]}]}]}, EV) is None


def test_parse_model_json_handles_wrapped_and_broken_text():
    assert lens_report.parse_model_json('앞 {"a": 1} 뒤') == {"a": 1}
    assert lens_report.parse_model_json("JSON 없음") is None
    assert lens_report.parse_model_json("{깨진") is None


def test_generate_skips_model_without_evidence(monkeypatch):
    monkeypatch.setattr(lens_report, "_call_model", lambda *_: (_ for _ in ()).throw(AssertionError("모델 호출 금지")))
    assert lens_report.generate_report([]) is None


def test_topic_triggers_research_and_merges_found_articles(monkeypatch):
    import lens_chat
    seen = {}
    extra = {"title": "환율 1차 보도", "date": "12.10", "note": "환율 1321.2원", "link": ""}

    def fake_research(topic, base):
        seen["topic"] = topic
        return list(base) + [extra]

    monkeypatch.setattr(lens_chat, "research", fake_research)
    monkeypatch.setattr(lens_report, "_call_model", lambda p: '{"title":"t","sections":[{"heading":"h","lines":[{"text":"환율은 1321.2원이었음.","refs":[2]}]}]}')
    doc = lens_report.generate_report([{"title": "환율 급등", "date": "12.15", "note": "1340원"}], "환율 동향")
    assert seen["topic"] == "환율 동향" and len(doc["sources"]) == 2 and not doc["sections"][0]["lines"][0].get("unverified")


def test_research_keeps_base_and_adds_found(monkeypatch):
    import lens_chat
    monkeypatch.setattr(lens_chat, "retrieve_evidence", lambda *a, **k: [{"title": "환율 B", "date": "12.10", "note": "n", "link": ""}])
    out = lens_chat.research("환율 동향", [{"title": "A", "date": "12.15", "note": "n", "link": ""}, {"title": "C", "date": "12.14", "note": "n", "link": ""}])
    assert [e["title"] for e in out] == ["A", "C", "환율 B"]


def test_research_prefers_title_matches_and_drops_passing_mentions(monkeypatch):
    import lens_chat
    found = [{"title": "환율 22원 급등", "date": "12.15", "note": "n", "link": ""}, {"title": "포스코 인사", "date": "12.12", "note": "환율 언급", "link": ""}]
    monkeypatch.setattr(lens_chat, "retrieve_evidence", lambda *a, **k: found)
    out = lens_chat.research("환율 동향", [{"title": "A", "date": "12.14", "note": "n", "link": ""}, {"title": "B", "date": "12.13", "note": "n", "link": ""}])
    assert [e["title"] for e in out] == ["A", "B", "환율 22원 급등"]
