"""웹툰 각본의 여야 표현 반려 검사 — 원문에 없는 '여당'이 화면 글에 있으면 각본을 반려한다."""
import sys
from pathlib import Path
from types import ModuleType

import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "common"))
import publishing  # noqa: E402


@pytest.fixture()
def pipeline(monkeypatch):
    fake_openai = ModuleType("openai_client")
    fake_openai.get_client = lambda: None
    monkeypatch.setitem(sys.modules, "openai_client", fake_openai)
    return publishing.load_module("test_party_guard_pipeline", HERE / "pipeline.py")


def _script(narration: str, dialogue_line: str = "") -> dict:
    cut = {"cut": 1, "narration": narration, "dialogue": [{"speaker": "A", "line": dialogue_line}] if dialogue_line else []}
    return {"page_title": "단식장 찾는 야권 공조", "closing_title": "공동투쟁 여부", "cuts": [cut]}


ARTICLE = "장동혁 국민의힘 대표가 7일 단식장을 찾는다. 여권의 탄핵 추진에 반대한다. 범야권 공동투쟁위를 제안했다."


def test_unsupported_ruling_party_label_is_rejected(pipeline):
    with pytest.raises(ValueError, match="여당"):
        pipeline._reject_unsupported_party_terms(_script("여당 대표가 7일 단식장을 찾을 예정입니다."), ARTICLE)


def test_dialogue_line_is_checked_too(pipeline):
    with pytest.raises(ValueError, match="야당"):
        pipeline._reject_unsupported_party_terms(_script("단식 8일째입니다.", "야당 위원장이 단식 중이에요"), ARTICLE)


def test_party_name_and_terms_from_article_pass(pipeline):
    pipeline._reject_unsupported_party_terms(_script("국민의힘 대표가 단식장을 찾습니다. 여권의 탄핵 추진에 반대합니다."), ARTICLE)


def test_rejection_message_is_usable_as_retry_feedback(pipeline):
    with pytest.raises(ValueError) as e:
        pipeline._reject_unsupported_party_terms(_script("여당은 한 달간 집회를 열었습니다."), ARTICLE)
    assert "정당 이름" in str(e.value)
