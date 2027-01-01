"""외부 키·모델·이미지 생성 없이 운영 중지 경계를 검사한다."""
import ast
from pathlib import Path

import pytest

import cost_hold
import podcast_voice
import video_settings
from content_rules import overstates_appeal


def test_image_and_batch_guards_precede_processing():
    root = Path(__file__).resolve().parents[2]
    for filename, names in {
        'pipelines/common/webtoon_image.py': ['generate_cut_image_to_file', 'generate_gpt_image_bytes', 'generate_cut_image'],
        'pipelines/common/openai_tts.py': ['get_api_key', 'synthesize'],
        'pipelines/common/openai_client.py': ['get_client'],
        'pipelines/webtoon/pipeline.py': ['run_article'],
        'pipelines/common/publishing.py': ['run_webtoon_with_retry'],
        'services/admin-api/openai_image.py': ['generate_image_bytes'],
        'pipelines/video/webtoon_video.py': ['generate_webtoon_video'],
    }.items():
        tree = ast.parse((root / filename).read_text())
        for name in names:
            fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == name)
            start = int(bool(ast.get_docstring(fn)))
            assert ast.unparse(fn.body[start]) == 'from cost_hold import require_generation_enabled'
            assert ast.unparse(fn.body[start+1]) == 'require_generation_enabled()'


@pytest.mark.parametrize('module,settings', [(podcast_voice, 'get_voice_settings'), (video_settings, 'get_render_settings')])
def test_paused_provider_never_falls_back(monkeypatch, module, settings):
    monkeypatch.setattr(module, settings, lambda **kw: {'provider': 'openai'})
    if module is podcast_voice:
        monkeypatch.setenv("PODCAST_GOOGLE_TTS_ENABLED", "1")
        monkeypatch.setattr(module, "_podcast_key", lambda: pytest.fail("unexpected key lookup"))
    else:
        monkeypatch.setattr(module, "_synthesize_polly", lambda *args: pytest.fail("unexpected fallback"))
    with pytest.raises(cost_hold.GenerationPaused):
        module.synthesize('검증')


def test_tentative_appeal():
    original = '양사는 향후 이의신청이나 행정소송 등 불복 절차를 검토할 수 있다.'
    for claim in ('불복 절차를 검토하고 있습니다.', '기업은 그 판단을 법정에서 물을 준비를 하고 있습니다.', '행정소송을 검토 중입니다.'):
        assert overstates_appeal(claim, original)
        assert not overstates_appeal(claim, claim)
    assert not overstates_appeal('불복 절차를 검토할 수 있습니다.', original)
    assert not overstates_appeal('이번 분기 투자를 검토하고 있습니다.', original)


def test_wrapped_429_stops_without_backoff(monkeypatch, tmp_path):
    import urllib.error
    import webtoon_image
    calls = []
    def fake_error():
        calls.append(1)
        raise RuntimeError('quota') from urllib.error.HTTPError('offline', 429, 'quota', {}, None)
    monkeypatch.setattr(webtoon_image.time, 'sleep', lambda *_: pytest.fail('retry'))
    with pytest.raises(RuntimeError, match='quota'):
        webtoon_image._retry_generate_and_write(fake_error, tmp_path/'unused', 3)
    assert calls == [1]


def test_schedules_cannot_be_rearmed_by_provisioning():
    import json
    root = Path(__file__).resolve().parents[1]
    for job in ['mustknow_auto', 'frontpage_auto', 'issueletter_auto']:
        assert '--state DISABLED' in (root/job/'provision.sh').read_text()
        targets = json.loads((root/job/'eventbridge-target.json').read_text())
        assert targets and all(t['RetryPolicy']['MaximumRetryAttempts'] == 0 for t in targets)


@pytest.mark.parametrize("missing", ["LENS_BUDGET_BUCKET", "VIDEO_MODE", "PODCAST_GOOGLE_TTS_ENABLED"])
def test_quiz_publication_needs_budget_and_voice_but_never_rearms_images(monkeypatch, missing):
    monkeypatch.setenv("LENS_BUDGET_BUCKET", "test")
    monkeypatch.setenv("VIDEO_MODE", "quiz")
    monkeypatch.setenv("PODCAST_GOOGLE_TTS_ENABLED", "1")
    cost_hold.require_publication_ready()
    with pytest.raises(cost_hold.GenerationPaused):
        cost_hold.require_generation_enabled()
    monkeypatch.delenv(missing)
    with pytest.raises(cost_hold.GenerationPaused):
        cost_hold.require_publication_ready()


def test_publication_guards_precede_processing():
    root = Path(__file__).resolve().parents[1]
    for path, name in (("frontpage_auto/run.py", "main"), ("mustknow_auto/run.py", "main"),
                       ("common/publishing.py", "publish_article")):
        fn = next(node for node in ast.parse((root / path).read_text()).body
                  if isinstance(node, ast.FunctionDef) and node.name == name)
        start = int(bool(ast.get_docstring(fn)))
        assert ast.unparse(fn.body[start]) == "from cost_hold import require_publication_ready"
        assert ast.unparse(fn.body[start+1]) == "require_publication_ready()"
