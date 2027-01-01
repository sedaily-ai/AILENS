"""각본 반려·깨진 JSON이 발행 경로의 재생성(최대 3번 시도)을 타는지, 자막이 넘치는 컷만 빠지는지 검사한다.
Bedrock·이미지 실제 호출 없음."""
import sys
from pathlib import Path
from types import ModuleType

import pytest
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "common"))
import publishing  # noqa: E402


def _valid_script():
    return {"cuts": [{"cut": i, "image_prompt": f"Scene {i}.", "narration": "설명"} for i in range(1, 9)]}


@pytest.fixture
def webtoon(monkeypatch):
    monkeypatch.setattr("cost_hold.require_generation_enabled", lambda: None)  # 모의 각본·이미지만 사용
    # pipeline.py import 시점의 OpenAI 키 조회(Secrets Manager)를 막는다.
    fake_openai = ModuleType("openai_client")
    fake_openai.get_client = lambda: None
    monkeypatch.setitem(sys.modules, "openai_client", fake_openai)
    mod = publishing.load_module("test_retry_webtoon_pipeline", HERE / "pipeline.py")
    import webtoon_image

    image_calls = []

    def fake_image(camera, scene, model, out_path, **kwargs):
        image_calls.append(scene)
        Image.new("RGB", (30, 20), "white").save(out_path)
        return True, None

    monkeypatch.setattr(mod.ddb_prompt, "load_prompt", lambda name: "## 0. 지침\n내용")
    monkeypatch.setattr(mod, "generate_cut_image_to_file", fake_image)
    monkeypatch.setattr(mod.compose_text, "compose", lambda *args, **kwargs: [])
    monkeypatch.setattr(mod, "stitch", lambda out, n: None)
    monkeypatch.setattr(webtoon_image, "get_bubble_detect", lambda: False)
    monkeypatch.setattr(webtoon_image, "get_bubble_style", lambda: False)
    mod.image_calls = image_calls
    return mod


def _script_responses(mod, monkeypatch, scripts):
    calls = []

    def fake_call_json(prompt, **kwargs):
        calls.append(prompt)
        result = scripts[len(calls) - 1]
        if isinstance(result, Exception):
            raise result
        return result

    monkeypatch.setattr(mod, "call_json", fake_call_json)
    return calls


def _article(tmp_path):
    path = tmp_path / "a_article.txt"
    path.write_text("기사 본문", encoding="utf-8")
    return path


def test_rejected_storyboard_is_regenerated_then_webtoon_built(webtoon, monkeypatch, tmp_path):
    calls = _script_responses(webtoon, monkeypatch, [{"cuts": []}, _valid_script()])
    script = publishing.run_webtoon_with_retry(webtoon, "a", _article(tmp_path), tmp_path, log_prefix="test", penguin=False)
    assert len(calls) == 2
    assert "[직전 시도가 반려된 이유]" not in calls[0]
    assert "[직전 시도가 반려된 이유]" in calls[1] and "8개" in calls[1]
    assert len(script["cuts"]) == 8
    assert len(webtoon.image_calls) == 8
    assert all((tmp_path / "a" / f"컷{n}.png").exists() for n in range(1, 9))


def test_storyboard_rejected_on_every_attempt_fails_before_images(webtoon, monkeypatch, tmp_path):
    bad = {"cuts": [{"cut": 1, "image_prompt": "x"}]}
    calls = _script_responses(webtoon, monkeypatch, [{"cuts": []}, bad, bad])
    with pytest.raises(webtoon.StoryboardRejected, match="8개"):
        publishing.run_webtoon_with_retry(webtoon, "a", _article(tmp_path), tmp_path, log_prefix="test", penguin=False)
    assert len(calls) == publishing.WEBTOON_SCRIPT_ATTEMPTS == 3
    assert webtoon.image_calls == []


def test_unreadable_json_is_retried_with_reason(webtoon, monkeypatch, tmp_path):
    calls = _script_responses(webtoon, monkeypatch, [ValueError("JSON 없음"), _valid_script()])
    script = publishing.run_webtoon_with_retry(webtoon, "a", _article(tmp_path), tmp_path, log_prefix="test", penguin=False)
    assert len(calls) == 2
    assert "JSON으로 읽지 못했다" in calls[1]
    assert len(script["cuts"]) == 8


def test_long_external_captions_keep_all_cuts(webtoon, monkeypatch, tmp_path):
    script_input = _valid_script()
    for cut in script_input["cuts"]:
        cut["narration"] = "그림 아래 설명 " * 100
        cut["dialogue"] = [{"speaker": "A", "line": "옛 대사"}]
    def fail_band(*args, **kwargs):
        raise webtoon.compose_text.NarrationOverflowError("자막이 너무 깁니다")
    monkeypatch.setattr(webtoon.compose_text, "compose", fail_band)
    _script_responses(webtoon, monkeypatch, [script_input])
    script = publishing.run_webtoon_with_retry(webtoon, "a", _article(tmp_path), tmp_path, log_prefix="test", penguin=False)
    assert len(script["cuts"]) == 8
    assert all((tmp_path / "a" / f"컷{n}.png").exists() for n in range(1, 9))
    assert all((tmp_path / "a" / f"컷{n}.textcaption").exists() for n in range(1, 9))


def test_resume_does_not_mark_old_images_as_text_free(webtoon, monkeypatch, tmp_path):
    out = tmp_path / "a"
    out.mkdir()
    Image.new("RGB", (30, 20), "white").save(out / "컷1.png")
    _script_responses(webtoon, monkeypatch, [_valid_script()])
    webtoon.run_article("a", str(_article(tmp_path)), tmp_path)
    assert not (out / "컷1.textcaption").exists()
    assert not (out / "컷2.textcaption").exists()


@pytest.mark.parametrize("job", ["frontpage-auto", "mustknow-auto", "publish", "manual", "repair"])
def test_penguin_publish_jobs_validate_before_art_and_resume(webtoon, monkeypatch, tmp_path, job):
    from test_penguin_episode import ARTICLE, draft
    article = tmp_path / "article.txt"
    article.write_text(ARTICLE)
    review = {"verdict": "edit", "lines": [{"cut": 2, "line": "생산라인 하나가 가동 중이야."}],
              "answer": "추가 설치는 검토 단계입니다."}
    calls = _script_responses(webtoon, monkeypatch, [{"cuts": []}, draft(), review])
    script = publishing.run_webtoon_with_retry(webtoon, "p", article, tmp_path, log_prefix=job)
    assert len(calls) == 3 and len(webtoon.image_calls) == 8
    assert script["penguin"]["quiz"]["correct"] == 0
    assert script["cuts"][1]["narration"] == review["lines"][0]["line"]
    assert script["penguin"]["quiz"]["answer"] == review["answer"]
    assert "image_prompt" not in calls[2]
    assert all((tmp_path / "p" / f"컷{n}.png").exists() for n in range(1, 9))
    publishing.run_webtoon_with_retry(webtoon, "p", article, tmp_path, log_prefix=job)
    assert len(calls) == 3 and len(webtoon.image_calls) == 8


def test_editor_new_numbers_fail_before_images(webtoon, monkeypatch, tmp_path):
    from test_penguin_episode import ARTICLE, draft
    article = tmp_path / "article.txt"
    article.write_text(ARTICLE)
    _script_responses(webtoon, monkeypatch, [draft(), {"verdict": "edit", "answer": "이미 5개입니다."}])
    with pytest.raises(webtoon.StoryboardRejected, match="수치"):
        webtoon.run_article("p", str(article), tmp_path, penguin=True)
    assert not webtoon.image_calls
