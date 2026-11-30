"""유형별 재생목록 넣기(2026-11-30)."""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent / "common")]
import youtube_upload as yu  # noqa: E402


def test_playlist_for_reads_secret_map():
    creds = {"playlists": {"SG1": "PL1"}}
    assert yu.playlist_for("SG1", creds) == "PL1"
    assert yu.playlist_for("SG2", creds) == ""
    assert yu.playlist_for("SG1", {}) == ""


def test_add_to_playlist_body(monkeypatch):
    calls = []
    monkeypatch.setattr(yu, "_api", lambda method, path, creds, body=None, token=None: calls.append((method, path, body)) or {})
    yu.add_to_playlist("abcdefghijk", "PL1", {}, token="t")
    assert calls == [("POST", "playlistItems?part=snippet",
                      {"snippet": {"playlistId": "PL1", "position": 0, "resourceId": {"kind": "youtube#video", "videoId": "abcdefghijk"}}})]


def test_remove_from_playlist_uses_item_id(monkeypatch):
    calls = []
    monkeypatch.setattr(yu, "_api", lambda method, path, creds, body=None, token=None: calls.append((method, path)) or {})
    yu.remove_from_playlist("ITEM1", {}, token="t")
    assert calls == [("DELETE", "playlistItems?id=ITEM1")]


def test_playlist_video_ids_follows_pages(monkeypatch):
    pages = iter([{"items": [{"id": "i1", "contentDetails": {"videoId": "a"}}], "nextPageToken": "n"},
                  {"items": [{"id": "i2", "contentDetails": {"videoId": "b"}}]}])
    monkeypatch.setattr(yu, "_api", lambda *a, **k: next(pages))
    assert yu.playlist_video_ids("PL1", {}, token="t") == {"a", "b"}
