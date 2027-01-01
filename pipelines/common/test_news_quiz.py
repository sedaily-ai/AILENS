"""자동 출제는 원문 발췌만 허용하며, 영상은 외부 서비스 없이 제작한다."""
import json
from pathlib import Path

from PIL import Image
import pytest

import news_quiz
import quiz_renderer
import video_settings


@pytest.fixture
def article():
    path = Path(__file__).parent / "testdata/card/example.json"
    return json.loads(path.read_text())


def test_auto_exam(article):
    exam = news_quiz.build_exam(article)
    assert exam == news_quiz.build_exam(article)
    questions = exam["questions"]
    assert len(questions) == 4
    assert len({q["evidence"] for q in questions[:3]}) == 3
    for q in questions[:3]:
        assert all(w in article["content"] for w in q["choices"])
        answer = q["choices"][q["answer"]-1]
        assert answer in q["evidence"] and answer in q["detail"]
        assert answer not in q["prompt"] and "____" in q["prompt"]
        assert q["detail"].strip("…") in q["evidence"]
    assert questions[3]["choices"][questions[3]["answer"]-1] == "X"
    assert "검토할 수 있다" in news_quiz.transcript(exam)
    stamp = quiz_renderer.load_exam(article, exam)
    for at in (3, 9, 15, 21, 27, 31, 35):
        quiz_renderer.frame(at, article, exam, stamp, Image.new("RGB", (840, 1050)))


def test_newspaper_input(article):
    del article["card_copy"]
    article["content"] = article["content"].replace("검토할 수 있다", "논의했다")
    exam = news_quiz.build_exam(article)
    q = exam["questions"][-1]
    assert (q["evidence"] in article["title"]) == (q["answer"] == 1)
    assert "검토할 수 있다" not in news_quiz.transcript(exam)


def test_short_source_not_invented(article):
    article["content"] = "근거가 모자란다. " * 4
    with pytest.raises(ValueError):
        news_quiz.build_exam(article)


def test_google_key_failure_never_falls_back(monkeypatch):
    monkeypatch.setattr(video_settings, "get_render_settings", lambda *a: dict(
        provider="google", voice="", engine="", language="", rate="", volume="", google_voice="Kore"))
    monkeypatch.setattr("google_tts.get_api_key", lambda: (_ for _ in ()).throw(RuntimeError("키 없음")))
    with pytest.raises(RuntimeError, match="키 없음"):
        video_settings.get_render_env()
