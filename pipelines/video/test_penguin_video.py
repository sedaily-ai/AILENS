"""발행용 숏폼 계약. 클라우드 호출 없이 검사한다."""
import copy
import sys
from pathlib import Path

import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "common"))

import penguin_video
import quiz_audio
import quiz_frames
import quiz_plan
import webtoon_video


@pytest.fixture
def episode():
    excerpt = "현재 생산라인 1개를 운영하고 있다."
    second = "생산라인을 2개까지 늘리는 방안은 검토 중이다."
    q = dict(question="증설은 어느 단계일까요?", choices=["검토", "완료"], correct=0, answer="아직 검토 중이다.")
    script = dict(
        penguin_source="ready",
        penguin=dict(quiz=copy.deepcopy(q), title="생산라인은 몇 개일까?"),
        quiz=dict(q, fact_ids=["b"]),
        selected_facts=[dict(fact_id="a", source_excerpt=excerpt), dict(fact_id="b", source_excerpt=second)],
        cuts=[dict(cut=i, line=f"그림{i}") for i in range(1, 9)],
    )
    lines = [
        "증설이 끝났을까요?",
        "어느 쪽이 맞을까요?",
        "증설은 검토 단계예요.",
        "지금은 생산라인 1개를 운영해요.",
        "2개까지 늘릴지 검토하고 있어요.",
        "그림으로 다시 볼까요?",
    ]
    draft = dict(
        mode="compare",
        beats=[dict(panel=i, line=line, facts=["a" if i == 4 else "b"]) for i, line in enumerate(lines, 1)],
    )
    return script, excerpt + " " + second, draft


def plan(episode, review=True):
    script, article, draft = episode

    def ask(system, data):
        return draft if system == quiz_plan.DIRECTOR else {"pass": review}

    return quiz_plan.plan(script, article, "2026-12-23", ask=ask)


def test_choice_lock_and_timeline(episode):
    result = plan(episode)
    assert result["quiz"] == episode[0]["penguin"]["quiz"]
    assert [c["duration"] for c in result["cuts"]] == [2, 3, 5, 4, 4, 3]
    assert sum(c["duration"] for c in result["cuts"][:2]) == 5
    episode[0]["quiz"]["correct"] = 1
    with pytest.raises(ValueError, match="공개 퀴즈"):
        plan(episode)


@pytest.mark.parametrize(
    "field,value",
    [
        ("line", "정답은 이미 나왔나요?"),
        ("line", "라인 1개를 늘리나요?"),
        ("line", "공장 증설 검증 중."),
        ("line", "가" * 25 + "요?"),
        ("panel", True),
        ("panel", 9),
        ("facts", []),
        ("facts", ["missing"]),
    ],
)
def test_bad_draft_never_published(episode, field, value):
    episode[2]["beats"][0][field] = value
    assert plan(episode) is None


def test_failed_review_and_missing_source(episode):
    assert plan(episode, review=False) is None
    with pytest.raises(ValueError, match="근거"):
        plan((episode[0], "다른 기사", episode[2]))


@pytest.mark.parametrize("mode", ["number", "scenario", "experiment", "compare"])
def test_reveal_frame(episode, tmp_path, mode):
    story = plan(episode)
    story["mode"] = mode
    story["quiz"]["question"] = {
        "experiment": "사각 패널은 왜 쓸까요?",
        "number": "50조 원은 얼마인가요?",
        "scenario": "모형에서 전세를 월세로 옮기면?",
        "compare": "전후 무엇이 바뀌었나요?",
    }[mode]
    story["quiz"]["answer"] = "웨이퍼와 비교해요."
    for cut in story["cuts"]:
        Image.new("RGB", (60, 40)).save(tmp_path / f"컷{cut['panel']}.png")
    story["cuts"] = [story["cuts"][2]]
    img = next(quiz_frames.frames(story, tmp_path, "2026-12-23", [1000] * 150))
    assert img.size == (1080, 1920)
    assert img.getpixel((105, 1010)) == (227, 255, 82)


def test_short_failure_keeps_original_route(episode, monkeypatch, tmp_path):
    monkeypatch.setattr("cost_hold.require_generation_enabled", lambda: None)  # 경로 분기만 모의 검사
    script, article, _ = episode
    for i in range(1, 9):
        (tmp_path / f"컷{i}.png").touch()
    calls = []

    def fail(*args):
        calls.append("quiz")
        raise ValueError("보류")

    def legacy(*args):
        calls.append("legacy")
        return [], 1

    monkeypatch.setattr(penguin_video, "generate", fail)
    monkeypatch.setattr(webtoon_video, "prepare_images", legacy)
    import types

    monkeypatch.setitem(sys.modules, "video_settings", types.ModuleType("video_settings"))
    monkeypatch.setitem(sys.modules, "webtoon_audio", types.ModuleType("webtoon_audio"))
    monkeypatch.setitem(
        sys.modules,
        "script_style_pass",
        types.SimpleNamespace(style_pass=lambda *a, **kw: dict(passed=False, calls=1)),
    )
    for flag in ["1", "0"]:
        monkeypatch.setenv("PENGUIN_QUIZ_VIDEO", flag)
        assert (
            webtoon_video.generate_webtoon_video(
                tmp_path.name, article, "테스트", "2026-12-23", script, tmp_path.parent
            )
            is None
        )
    assert calls == ["quiz", "legacy", "legacy"]


def test_no_partial_files(episode, monkeypatch, tmp_path):
    import types

    monkeypatch.setitem(
        sys.modules, "video_settings", types.SimpleNamespace(get_render_settings=lambda: {"provider": "openai"})
    )
    monkeypatch.setattr(penguin_video, "plan", lambda *a: plan(episode))
    monkeypatch.setattr(penguin_video, "soundtrack", lambda *_: None)

    def broken(story, folder, dest, *args):
        (dest / "video.mp4").write_bytes(b"bad")
        raise ValueError("failure")

    monkeypatch.setattr(penguin_video, "render", broken)
    (tmp_path / "video.mp4").write_bytes(b"old")
    with pytest.raises(ValueError, match="failure"):
        penguin_video.generate(tmp_path, episode[1], "2026-12-23", episode[0], "test")
    assert (tmp_path / "video.mp4").read_bytes() == b"old"
    assert not (tmp_path / "script.json").exists()


def test_empty_audio_rejected(monkeypatch):
    monkeypatch.setattr(quiz_audio, "_pcm", lambda *args: [0] * 1200)
    with pytest.raises(ValueError, match="빈 음성"):
        quiz_audio._fit(b"", 2)


def test_published_quiz_reuses_cuts_and_checks_source(episode, monkeypatch, tmp_path):
    from penguin_episode import SPEAKERS
    import published_episode as published
    script, article, _ = episode
    images = [dict(url=str(n), caption=f"{speaker}　그림{n}") for n, speaker in enumerate(SPEAKERS, 1)]
    images[0]["penguin"] = script["penguin"]
    monkeypatch.setattr(published, "_panel", lambda url, path: path.write_text(url))
    restored = published.restore(dict(images=images), article, tmp_path)
    assert quiz_plan._material(restored, article)["quiz"] == script["penguin"]["quiz"]
    assert (tmp_path / "컷8.png").read_text() == "8"
    assert published.restore(dict(images=images[:7]), article, tmp_path) == {}
    images[1]["url"] = images[0]["url"]
    with pytest.raises(ValueError):
        published.restore(dict(images=images), article, tmp_path)


def test_restore_rejects_external_host(tmp_path):
    import published_episode
    with pytest.raises(ValueError):
        published_episode._panel("https://example.org/media/cut.webp", tmp_path / "cut.png")


def test_repair_uses_episode_before_news(monkeypatch, tmp_path):
    import json
    import publishing
    import published_episode
    mod = publishing.load_module("repair_test", Path(__file__).resolve().parents[1] / "scripts/repair_missing_formats.py")
    output = tmp_path / "one"
    output.mkdir()
    (output / "script.json").write_text(json.dumps({"cuts": [{"narration": "확인"}]}))
    video = output / "video.mp4"
    video.write_bytes(b"mock")
    monkeypatch.setattr(published_episode, "restore", lambda *args: {"cuts": [1]})
    monkeypatch.setattr(webtoon_video, "generate_webtoon_video", lambda *args, **kw: dict(mp4_path=video, thumb_path=None))
    monkeypatch.setattr(publishing, "generate_video", lambda *args, **kw: pytest.fail("뉴스 영상 중복 생성"))
    monkeypatch.setattr(mod, "measured_duration", lambda path: 21)
    article = dict(key="one", title="제목", content="기사")
    result = mod._make_video(article, None, tmp_path, lambda path, key: key, "20261223", {})
    assert result["duration_seconds"] == 21 and result["transcript"] == "확인"
    assert result["video_url"].endswith(".mp4")


def test_unsubstantiated_headline_number_uses_checked_question(episode):
    episode[0]['penguin']['title'] = '공장은 888개일까?'
    assert plan(episode)['title'] == episode[0]['quiz']['question']


def test_last_retry_still_requires_editor(episode):
    script, article, draft = episode
    bad = copy.deepcopy(draft)
    bad['beats'][2]['facts'] = ['unknown']
    responses = iter((bad, bad, draft, {'pass': True}))
    def ask(prompt, data):
        if 'feedback' in data:
            assert 'reveal' in data['feedback']
        return next(responses)
    assert quiz_plan.plan(script, article, '2026-12-24', ask=ask)['quiz'] == script['penguin']['quiz']


@pytest.mark.parametrize("mode", ["quiz", "webtoon", "news", ""])
def test_repair_never_starts_paid_video(monkeypatch, tmp_path, mode):
    import publishing
    import published_episode
    mod = publishing.load_module("repair_guard", Path(__file__).resolve().parents[1] / "scripts/repair_missing_formats.py")
    monkeypatch.setattr(publishing, "VIDEO_MODE", mode)
    monkeypatch.setattr(published_episode, "restore", lambda *args: {})
    monkeypatch.setattr(publishing, "generate_video", lambda *args, **kw: pytest.fail("유료 영상 전환"))
    assert mod._make_video(dict(key="one", content="기사"), None, tmp_path, None, "20261223", {}) is None
