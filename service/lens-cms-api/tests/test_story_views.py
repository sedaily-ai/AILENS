"""타임머신 이야기 읽은 수와 오늘의 인기 이야기."""
import os
import sys
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import MagicMock

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent))
os.environ.setdefault("ADMIN_INTERNAL_TOKEN", "test")
sys.modules.setdefault("db", MagicMock())

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import routes_story_views  # noqa: E402
import story_views  # noqa: E402

START = date(2026, 12, 30)


@pytest.fixture
def clock(monkeypatch, tmp_path):
    now = {"day": START}
    monkeypatch.setattr(story_views, "_PATH", str(tmp_path / "views.sqlite3"))
    monkeypatch.setattr(story_views, "_today", lambda: now["day"])
    return now


def _read(story, people):
    for n in range(people):
        story_views.record(story, f"10.0.0.{n}", "ua")


def test_same_person_counts_once_a_day(clock):
    for _ in range(5):
        story_views.record("cur-car", "10.0.0.1", "ua")
    clock["day"] += timedelta(days=1)
    assert story_views.pick() is None  # 다섯 번 열었어도 한 사람이다


def test_most_read_story_wins_and_stays_for_the_day(clock):
    _read("cur-car", 4)
    _read("cur-ramen", 9)
    assert story_views.pick() is None  # 오늘 읽은 것은 내일부터 센다
    clock["day"] += timedelta(days=1)
    assert story_views.pick() == "cur-ramen"
    _read("cur-car", 50)
    assert story_views.pick() == "cur-ramen"


def test_story_changes_every_day_even_if_ranking_does_not(clock):
    ranking = ["cur-ramen", "cur-car", "cur-seoul", "cur-ai", "cur-books"]
    picks = []
    for _ in range(12):
        for n, story in enumerate(ranking):
            _read(story, 20 - n)
        clock["day"] += timedelta(days=1)
        picks.append(story_views.pick())
    assert picks == [ranking[n % 4] for n in range(12)]


def test_old_reads_are_not_popular(clock):
    _read("cur-car", 9)
    clock["day"] += timedelta(days=story_views.WINDOW_DAYS + 1)
    assert story_views.pick() is None


def test_unwritable_file_does_not_break_the_page(monkeypatch, tmp_path):
    monkeypatch.setattr(story_views, "_PATH", str(tmp_path / "no" / "views.sqlite3"))
    story_views.record("cur-car", "10.0.0.1", "ua")
    assert story_views.pick() is None


def test_routes(clock, monkeypatch):
    monkeypatch.setattr(routes_story_views, "_LIMIT", routes_story_views.SlidingWindowLimiter(per_key=3, total=100))
    client = TestClient(main.app)
    for n in range(3):
        assert client.post("/api/v2/posts/stories/cur-car/view", headers={"X-Forwarded-For": f"10.0.0.{n}"}).status_code == 204
    assert client.post("/api/v2/posts/stories/unknown/view").status_code == 404
    clock["day"] += timedelta(days=1)
    res = client.get("/api/v2/posts/stories/pick")
    assert res.json() == {"story": "cur-car"} and res.headers["cache-control"] == "no-store"
    codes = [client.post("/api/v2/posts/stories/cur-ai/view", headers={"X-Forwarded-For": "9.9.9.9"}).status_code for _ in range(4)]
    assert codes == [204, 204, 204, 429]
