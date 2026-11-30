"""쇼츠 첫 장면 = 세로 썸네일 표지(2026-11-30) — doc_plan.build_shorts(cover=)와 prism_batch._shorts_cover_url."""
import datetime as dt
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
sys.path.insert(0, str(Path(__file__).parent))

import doc_plan  # noqa: E402
import prism_batch  # noqa: E402


def _script():
    return {"cuts": [
        {"type": "highlight", "caption": [{"text": "Index calm,"}, {"text": "stocks swinging", "emphasis": True}],
         "narration": "Index calm but stocks swing."},
        {"type": "highlight", "style": {"scene": "date"}, "caption": "Nov 30", "narration": "Today is November 30."},
        {"type": "stat", "data": {"value": 98.8, "unit": "%", "label": "VI triggers"}, "narration": "Triggers rose 98.8 percent."},
        {"type": "closing", "narration": "Long outro."},
    ]}


def test_cover_replaces_first_scene_only():
    short, plan = doc_plan.build_shorts(_script(), cover="https://x/v.jpg")
    assert plan[0] == {"kind": "cover", "src": "https://x/v.jpg"}
    assert plan[1]["kind"] == "number" and plan[-1]["kind"] == "end"
    # 첫 컷 음성·대본은 그대로
    assert short["cuts"][0]["narration"] == "Index calm but stocks swing."


def test_no_cover_keeps_text_first_scene():
    _, plan = doc_plan.build_shorts(_script())
    assert plan[0]["kind"] == "statement" and plan[0].get("instant") is True


class FakeS3:
    def __init__(self, fail=False):
        self.fail, self.calls = fail, []

    def upload_file(self, path, bucket, key, ExtraArgs=None):
        if self.fail:
            raise RuntimeError("denied")
        self.calls.append((bucket, key, ExtraArgs))


def test_cover_url_uploads_vertical_thumb(tmp_path):
    v = tmp_path / "thumb_v.jpg"
    v.write_bytes(b"jpg")
    s3 = FakeS3()
    url = prism_batch._shorts_cover_url(s3, {"v": v}, dt.date(2026, 11, 30), "prism-x-08")
    key = "media/prism-thumb/20261130/prism-x-08-v.jpg"
    assert s3.calls == [(prism_batch.CMS_MEDIA_BUCKET, key, {"ContentType": "image/jpeg"})]
    assert url == f"https://{prism_batch.CMS_MEDIA_BUCKET}.s3.us-east-1.amazonaws.com/{key}"


def test_cover_url_none_without_thumb_or_on_failure(tmp_path):
    day = dt.date(2026, 11, 30)
    assert prism_batch._shorts_cover_url(FakeS3(), None, day, "j") is None
    assert prism_batch._shorts_cover_url(FakeS3(), {"v": tmp_path / "missing.jpg"}, day, "j") is None
    v = tmp_path / "thumb_v.jpg"
    v.write_bytes(b"jpg")
    assert prism_batch._shorts_cover_url(FakeS3(fail=True), {"v": v}, day, "j") is None
