"""publish_article 생성 순서 — 레터·팟캐스트(1단계)가 통과해야 웹툰·영상(2단계)을 만든다(2026-12-07).

1단계가 실패한 기사에 웹툰 각본·이미지·영상 비용을 쓰지 않는 것이 목적이다. 외부 호출(Bedrock·S3·CMS)은 모두 가짜로 바꾼다.
"""
import sys
import threading
import types
from pathlib import Path

import pytest

import publishing as pu


class _Recorder:
    def __init__(self):
        self.events: list[str] = []
        self.payload = None
        self._lock = threading.Lock()

    def add(self, name: str) -> None:
        with self._lock:
            self.events.append(name)


def _fake_modules(monkeypatch, rec: _Recorder):
    def create_post(data, created_by):
        rec.payload = data
        rec.add("create_post")
        return {"id": 1, "slug": "slug"}

    mods = {
        "facts_extract": {"extract_facts": lambda content, today: ""},
        "s3_utils": {"upload_media": lambda s3, path, key, bucket: f"https://media/{key}"},
        "config": {"CMS_MEDIA_BUCKET": "bucket"},
        "lens_cms_client": {
            "create_post": create_post,
            "set_status": lambda pid, status: None,
        },
        "headline": {"generate": lambda *a, **k: None},
        "taxonomy": {"classify_article": lambda *a, **k: (None, None)},
    }
    for name, attrs in mods.items():
        monkeypatch.setitem(sys.modules, name, types.SimpleNamespace(**attrs))
    monkeypatch.setattr(pu, "_warm_up_clients", lambda: None)
    monkeypatch.setattr(pu, "parse_letters", lambda raw: ["◾ 설비", "설비 투자액은 12억 원입니다."] + ["문단"] * pu.MIN_LETTER_PARAGRAPHS)
    monkeypatch.setattr(pu, "measured_duration", lambda path: 1)


def _run(tmp_path: Path, monkeypatch, *, letter_fails=False, podcast_fails=False):
    monkeypatch.setattr("cost_hold.require_publication_ready", lambda: None)  # 아래 외부 작업은 모두 가짜다.
    rec = _Recorder()
    _fake_modules(monkeypatch, rec)

    def letter_run(name, article_path, out_dir, *, visual_out):
        if letter_fails:
            raise ValueError("레터 검사 실패")
        p = Path(out_dir) / "레터.md"
        p.write_text("[제목] 제목\n\n[리드] 리드", encoding="utf-8")
        visual_out.append({"kind": "metric", "items": ["설비 투자액은 12억 원"]})
        visual_out.append({"kind": "card", "items": ["제목", "요약", "근거1", "근거2"]})
        rec.add("letter_done")
        return p

    def podcast_run(name, article_path, out_dir):
        if podcast_fails:
            raise ValueError("팟캐스트 대본 품질 검사 실패: 금지 화자 표현: 제가")
        p = Path(out_dir) / "팟캐스트.mp3"
        p.write_bytes(b"mp3")
        rec.add("podcast_done")
        return p

    def card(*a, **k):
        rec.add("webtoon_start")
        raise RuntimeError("웹툰 생략(테스트)")  # 웹툰 실패는 흡수되어 웹툰 없이 발행된다

    def video(*a, **k):
        rec.add("video_start")
        return None  # 영상 없이 발행

    monkeypatch.setattr(pu, "make_card", card)
    monkeypatch.setattr(pu, "VIDEO_MODE", "webtoon")
    monkeypatch.setattr(pu, "run_webtoon_with_retry", lambda *a, **kw: pytest.fail("8컷 호출"))
    monkeypatch.setattr(pu, "generate_video", video)

    # 단신(3문장 이하 또는 250자 미만)은 레터 대상에서 빠지므로(2026-12-20) 원문을 15문장으로 둔다.
    article = {"content": "설비 투자액은 12억 원이다. " + "회사가 올해 설비 투자를 크게 늘리겠다고 밝혔다. " * 15, "title": "제목", "sub_title": "부제", "photo_url": None}
    kwargs = dict(
        name="n1", source_url="https://www.sedaily.com/article/1", paper_section="전체", display_order=1,
        log_prefix="test", letters_mod=types.SimpleNamespace(run_article=letter_run),
        podcast_mod=types.SimpleNamespace(run_article=podcast_run),
        results={},
    )
    return rec, lambda: pu.publish_article(article, tmp_path, None, "20261207", **kwargs)


@pytest.mark.parametrize("letter_fails,podcast_fails", [(True, False), (False, True)])
def test_failed_text_stage_skips_webtoon_and_video(tmp_path, monkeypatch, letter_fails, podcast_fails):
    rec, run = _run(tmp_path, monkeypatch, letter_fails=letter_fails, podcast_fails=podcast_fails)
    with pytest.raises(ValueError):
        run()
    assert "webtoon_start" not in rec.events and "video_start" not in rec.events
    assert "create_post" not in rec.events


def test_media_stage_starts_after_both_text_formats(tmp_path, monkeypatch):
    rec, run = _run(tmp_path, monkeypatch)
    assert run() == "published_no_video"
    ev = rec.events
    first_media = ev.index("webtoon_start")
    assert "video_start" not in ev
    assert ev.index("letter_done") < first_media and ev.index("podcast_done") < first_media
    assert ev[-1] == "create_post"
    items = rec.payload["body_inline"]["lenses"]
    assert items[0]["visuals"][0]["anchor"] == "설비 투자액은 12억 원입니다."
    assert all("visuals" not in item for item in items[1:])


@pytest.mark.parametrize("parallel", [True, False])
def test_publish_card_only_in_webtoon_slot(tmp_path, monkeypatch, parallel):
    rec, run = _run(tmp_path, monkeypatch)
    monkeypatch.setattr(pu, "PUBLISH_PARALLEL", parallel)
    def card(article, directory, upload, prefix):
        assert article["card_lines"] == ["제목", "요약", "근거1", "근거2"]
        assert article["letter_raw"] == "[제목] 제목\n\n[리드] 리드"
        url = upload(tmp_path / "example.png", f"media/{prefix}/cards/example.png")
        return {"core_question": "기사"}, ["설명"], [{"url": url, "caption": "설명"}]
    monkeypatch.setattr(pu, "make_card", card)
    assert run() == "published_no_video"
    toon = rec.payload["body_inline"]["lenses"][1]
    assert toon["label"] == "웹툰" and not toon["pending"]
    assert len(toon["images"]) == 1 and toon["bullets"] == ["설명"]
    assert rec.payload["cover_image_url"] == toon["images"][0]["url"]
    assert "video_start" not in rec.events


def test_publish_keeps_verified_diagram_in_cms_payload(tmp_path, monkeypatch):
    import letter_diagrams
    rec, run = _run(tmp_path, monkeypatch)
    lead = "설비 투자액은 12억 원입니다."
    paragraphs = [lead, "◾ 본문", "회사가 올해 설비 투자를 크게 늘리겠다고 밝혔습니다."] + ["문단"] * pu.MIN_LETTER_PARAGRAPHS
    monkeypatch.setattr(pu, "parse_letters", lambda raw: paragraphs)
    enrich = letter_diagrams.enrich
    def ask(prompt, data):
        if prompt == letter_diagrams.DESIGN:
            return {"panels": [dict(index=0, kind="conditions", title="투자 개요",
                rows=[["항목", "설비 투자"], ["금액", "12억 원"]])]}
        return {"decisions": {"chart_A": True}}
    monkeypatch.setattr(letter_diagrams, 'enrich', lambda *args: enrich(*args, ask=ask))
    run()
    letter = rec.payload["body_inline"]["lenses"][0]
    assert letter["panels"][0]["anchor"] == lead
    assert len(letter["panel_digest"]) == 64


@pytest.mark.parametrize("mode,broken", [("quiz", False), ("quiz", True), ("news", False), ("webtoon", False)])
def test_quiz_uses_this_card_and_never_calls_legacy_video(tmp_path, monkeypatch, mode, broken):
    rec, run = _run(tmp_path, monkeypatch)
    monkeypatch.setattr(pu, "VIDEO_MODE", mode)
    path = tmp_path / "current-card.png"

    def card(article, directory, upload, prefix):
        url = upload(path, "media/card.png")
        return {}, ["요약"], [{"url": url, "caption": "요약"}]

    def quiz(article, card_path, directory):
        rec.add("quiz")
        assert card_path == path
        if broken:
            raise ValueError("근거 누락")
        return dict(mp4_path=directory / "quiz.mp4", thumb_path=directory / "quiz.jpg",
                    transcript="기사 퀴즈와 정답")

    monkeypatch.setattr(pu, "make_card", card)
    monkeypatch.setattr(pu, "make_quiz", quiz)
    old = tmp_path / "n1"
    old.mkdir()
    (old / "script.json").write_text("이전 영상 대본은 읽으면 안 됨")
    expect_video = mode == "quiz" and not broken
    assert run() == ("published" if expect_video else "published_no_video")
    assert "video_start" not in rec.events
    assert rec.events.count("quiz") == int(mode == "quiz")
    body = rec.payload["body_inline"]
    assert body["needs_video"] is not expect_video
    video = body["lenses"][3]
    assert video["pending"] is not expect_video
    if expect_video:
        assert video["transcript"] == "기사 퀴즈와 정답"
        assert video["video_url"].endswith("-video.mp4") and video["thumbnail_url"].endswith("-thumb.jpg")
    else:
        assert not video["video_url"] and not video["transcript"]


def test_no_quiz_if_card_failed(tmp_path, monkeypatch):
    rec, run = _run(tmp_path, monkeypatch)
    monkeypatch.setattr(pu, "VIDEO_MODE", "quiz")
    monkeypatch.setattr(pu, "make_quiz", lambda *a: pytest.fail("카드 없는 영상"))
    assert run() == "published_no_video"
    assert rec.payload["body_inline"]["lenses"][3]["pending"]


def test_retry_checks_the_same_source_as_the_saved_post(tmp_path, monkeypatch):
    rec, run = _run(tmp_path, monkeypatch)
    assert run() == "published_no_video"
    cms = sys.modules["lens_cms_client"]
    monkeypatch.setattr(cms, "find_by_source_url",
                        lambda url: rec.payload if url == rec.payload["source_url"] else None, raising=False)
    assert pu.already_published("https://www.sedaily.com/article/1?tracking=retry")
    assert not pu.already_published("https://www.sedaily.com/article/2")
    assert not pu.already_published("")
    assert rec.events.count("create_post") == 1


def test_failed_status_does_not_retry_creation(tmp_path, monkeypatch):
    rec, run = _run(tmp_path, monkeypatch)

    def fail(post_id, status):
        assert (post_id, status) == (1, "published")
        raise TimeoutError("CMS")

    monkeypatch.setattr(sys.modules["lens_cms_client"], "set_status", fail)
    with pytest.raises(TimeoutError):
        run()
    assert rec.events.count("create_post") == 1
