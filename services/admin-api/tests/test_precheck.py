"""발행 전 점검(강조 기호·단정 표현) — 알려 주기만 하고 글을 바꾸지 않는다."""
from __future__ import annotations

import json

from routes import issue_letters, posts

SOURCE = "양사는 이의신청이나 행정소송 등 불복 절차를 검토할 수 있다."
POST = {"id": "p1", "headline": "제목", "body_inline": {"lenses": [
    {"label": "레터", "paragraphs": ["양사는 행정소송 등 불복 절차를 준비하고 있습니다.", "노조법 ==28조 개정", "==정상== 표시"]}]}}


def _get(monkeypatch, query, article=SOURCE, note=None):
    monkeypatch.setattr(posts.posts_repo, "get", lambda post_id, channel=None: POST)
    monkeypatch.setattr(posts.video_remake, "article_for_post", lambda post: {"article": article, "note": note})
    return json.loads(posts.handle_get({}, {"id": "p1"}, query)["body"])


def test_precheck_shows_output_next_to_source(monkeypatch):
    found = _get(monkeypatch, {"precheck": "1"})["precheck"]
    assert found["overstated"] == [{"format": "레터", "output": "양사는 행정소송 등 불복 절차를 준비하고 있습니다.", "source": SOURCE}]
    assert found["marks"] == [{"format": "레터", "text": found["marks"][0]["text"]}] and "==28조" in found["marks"][0]["text"]


def test_precheck_says_why_source_was_not_compared(monkeypatch):
    found = _get(monkeypatch, {"precheck": "1"}, article="", note="원문을 찾지 못했습니다")["precheck"]
    assert found["overstated"] == [] and found["note"] == "원문을 찾지 못했습니다" and found["marks"]


def test_plain_get_does_not_read_source(monkeypatch):
    assert "precheck" not in _get(monkeypatch, {})


def test_issue_letter_warns_about_broken_marks(monkeypatch):
    letter = {"id": 1, "title": "제목", "sections": [{"paragraphs": [["앞 ==깨진 표시"], ["==정상=="]]}]}
    monkeypatch.setattr(issue_letters.repo, "get_letter", lambda letter_id: (200, {"letter": letter, "publish_problems": []}))
    body = json.loads(issue_letters.handle_get({}, {"id": "1"}, {})["body"])
    assert body["mark_warnings"] == ["앞 ==깨진 표시"] and body["publish_problems"] == []
