"""discovery.fetch_paper_candidates 시험 — 인쇄일 기준으로 D-1·D 파일에서 지면 기사만 모은다.
S3는 호출하지 않고 `_download_root`를 가짜 XML로 바꾼다."""
import importlib.util
import xml.etree.ElementTree as ET
from pathlib import Path

PIPELINE = Path(__file__).parent / "pipeline.py"


def _load():
    spec = importlib.util.spec_from_file_location("discovery_under_test", PIPELINE)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _item(nsid, title, *, paper_no=None, paper_date=None, paragraph="BOX", cat="증권"):
    paper = ""
    if paper_no is not None or paper_date is not None:
        paper = (
            "<paper><editingInfo>"
            + (f"<paperNumber>{paper_no}</paperNumber>" if paper_no is not None else "")
            + f"<paragraph>{paragraph}</paragraph></editingInfo>"
            + (f"<publishInfo><date>{paper_date}</date></publishInfo>" if paper_date else "")
            + "</paper>"
        )
    return (
        f"<item><nsid>{nsid}</nsid><key>{nsid}</key><title>{title}</title>"
        f'<category name="{cat}"/><content>본문</content>{paper}</item>'
    )


def _root(*items):
    return ET.fromstring("<root>" + "".join(items) + "</root>")


def _patch(mod, monkeypatch, files):
    calls = []

    def fake_download(s3, date):
        calls.append(date)
        return files.get(date)

    monkeypatch.setattr(mod, "_s3_client", lambda profile: object())
    monkeypatch.setattr(mod, "_download_root", fake_download)
    return calls


def test_scans_previous_and_print_day_and_keeps_only_print_date_issue(monkeypatch):
    mod = _load()
    files = {
        "20261207": _root(
            _item("1", "어제 웹·오늘 지면 3면", paper_no=3, paper_date="20261208"),
            _item("2", "어제 웹·어제 지면", paper_no=3, paper_date="20261207"),
            _item("3", "지면 정보 없음"),
            _item("4", "지면 날짜 없음", paper_no=5),
        ),
        "20261208": _root(
            _item("5", "오늘 웹·오늘 지면 1면", paper_no=1, paper_date="20261208", paragraph="TOP"),
            _item("1", "중복 nsid", paper_no=9, paper_date="20261208"),
        ),
    }
    calls = _patch(mod, monkeypatch, files)
    out = mod.fetch_paper_candidates("20261208")
    assert calls == ["20261207", "20261208"]
    assert [a["nsid"] for a in out] == ["1", "5"]
    assert out[0]["paper_number"] == "3"  # 먼저 찾은 것을 유지


def test_missing_file_is_skipped(monkeypatch):
    mod = _load()
    _patch(mod, monkeypatch, {"20261208": _root(_item("7", "당일만", paper_no=2, paper_date="20261208"))})
    assert [a["nsid"] for a in mod.fetch_paper_candidates("20261208")] == ["7"]


def test_no_files_returns_empty(monkeypatch):
    mod = _load()
    _patch(mod, monkeypatch, {})
    assert mod.fetch_paper_candidates("20261208") == []


def test_letter_metadata_excludes_email():
    item = ET.fromstring("<item><title>기사</title><date>2026-12-21</date>"
                         "<author>김태호 기자(a@example.org),김지영 기자(b@example.org)</author></item>")
    article = _load()._parse_item(item)
    assert "byline" not in article and "김태호" not in str(article)
    assert article["report_date"] == "2026-12-21"
    assert "@" not in str(article)
