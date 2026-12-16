"""AI LENS 보고서 초안 정리 단위 테스트 (AWS 미접속).

실행: cd service/backend && python3 -m pytest tests/test_lens_report.py -v
"""
from __future__ import annotations

import sys
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from services.chat import lens_report  # noqa: E402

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
