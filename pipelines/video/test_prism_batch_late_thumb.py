"""prism_batch._late_shorts_thumbnail — 쇼츠 썸네일을 시간을 두고 다시 지정(2026-11-30 쇼츠 탭 미반영 문제)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
sys.path.insert(0, str(Path(__file__).parent))

import prism_batch  # noqa: E402


class Recorder:
    def __init__(self):
        self.sleeps, self.sets, self.puts = [], [], []


def _run(monkeypatch, status, thumbs={"v": Path("v.jpg")}, creds={"x": 1}, fail=False):
    rec = Recorder()

    def fake_set(video_id, path, c):
        if fail:
            raise RuntimeError("quota")
        rec.sets.append(video_id)

    monkeypatch.setattr(prism_batch.youtube_upload, "set_thumbnail", fake_set)
    monkeypatch.setattr(prism_batch, "_put_json", lambda s3, key, body: rec.puts.append(dict(body)))
    prism_batch._late_shorts_thumbnail(None, "k", status, thumbs, creds, sleep=rec.sleeps.append)
    return rec


def test_sets_twice_after_waiting(monkeypatch):
    status = {"stage": "done", "youtube_shorts_url": "https://www.youtube.com/shorts/v1dIfCEHgzo"}
    rec = _run(monkeypatch, status)
    assert rec.sleeps == [600, 1200]
    assert rec.sets == ["v1dIfCEHgzo", "v1dIfCEHgzo"]
    assert status["shorts_thumbnail_late"] == "set 2/2"
    assert all(p["stage"] == "done" for p in rec.puts)  # 완료 상태는 그대로


def test_skips_without_shorts_or_thumbnail(monkeypatch):
    rec = _run(monkeypatch, {"stage": "done"})
    assert rec.sleeps == [] and rec.sets == []
    rec = _run(monkeypatch, {"youtube_shorts_url": "https://www.youtube.com/shorts/abc"}, thumbs=None)
    assert rec.sleeps == [] and rec.sets == []


def test_failure_is_recorded_not_raised(monkeypatch):
    status = {"stage": "done", "youtube_shorts_url": "https://www.youtube.com/shorts/abc"}
    rec = _run(monkeypatch, status, fail=True)
    assert "quota" in status["shorts_thumbnail_late_error"]
    assert len(rec.puts) == 2
