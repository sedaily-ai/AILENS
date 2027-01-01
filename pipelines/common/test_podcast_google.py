"""유료 요청 없이 팟캐스트의 키 분리, 합성 규격, 비용 차단을 검증한다."""
import base64
import importlib.util
import io
import json
from pathlib import Path
import shutil
import urllib.error
from unittest.mock import Mock

import pytest

import google_tts
import podcast_voice as podcast


@pytest.fixture(autouse=True)
def isolated(monkeypatch):
    monkeypatch.setenv("PODCAST_GOOGLE_TTS_ENABLED", "1")
    monkeypatch.setattr(podcast, "reserve_voice", lambda **kwargs: Mock())
    secret = Mock()
    secret.get_secret_value.return_value = {"SecretString": '{"api_key":"local-test"}'}
    monkeypatch.setattr(podcast.boto3, "client", Mock(return_value=secret))
    monkeypatch.setattr(google_tts, "get_api_key", lambda: pytest.fail("영상 키 사용"))
    opener = Mock()
    opener.open.side_effect = AssertionError("외부 요청 차단")
    monkeypatch.setattr(google_tts.urllib.request, "build_opener", Mock(return_value=opener))
    return secret, opener.open


def response(audio, mime="audio/wav", finish="STOP"):
    part = {"inlineData": {"data": base64.b64encode(audio).decode(), "mimeType": mime}}
    candidate = {"finishReason": finish, "content": {"parts": [part]}}
    return io.BytesIO(json.dumps({"candidates": [candidate]}).encode())


def test_disabled_before_credentials_or_script(monkeypatch, isolated):
    monkeypatch.delenv("PODCAST_GOOGLE_TTS_ENABLED")
    with pytest.raises(podcast.GenerationPaused):
        podcast.preview_wav("테스트", "Algieba")
    with pytest.raises(podcast.GenerationPaused):
        podcast.synthesize("테스트")
    isolated[0].get_secret_value.assert_not_called()
    isolated[1].assert_not_called()


@pytest.mark.parametrize("doc", [
    "", "## PROVIDER\npolly", "## PROVIDER\ngoogle\n## GOOGLE_VOICE\nunknown",
    "## PROVIDER\ngoogle\n## GOOGLE_VOICE\nKore\n## GOOGLE_VOICE\nCharon",
])
def test_invalid_setting(monkeypatch, doc, isolated):
    monkeypatch.setattr(podcast, "get_voice_settings", lambda: podcast.parse_prompt_doc(doc))
    with pytest.raises((ValueError, podcast.GenerationPaused)):
        podcast.published_voice()
    isolated[0].get_secret_value.assert_not_called()


def test_preview(isolated):
    secret, send = isolated
    send.side_effect = [response(bytes(24000), "audio/L16;codec=pcm;rate=24000")]
    assert podcast.preview_wav("경제 소식입니다.", "Algieba") == google_tts._pcm_to_wav(bytes(24000))
    secret.get_secret_value.assert_called_once_with(SecretId="ai-labs/lens-podcast-google-tts")
    send.assert_called_once()
    request = send.call_args.args[0]
    assert request.get_header("X-goog-api-key") == "local-test"
    assert "local-test" not in request.full_url
    body = json.loads(request.data)
    assert body["contents"][0]["parts"] == [
        {"text": "경제 소식입니다.", "speechMetadata": {"style": podcast.DIRECTION}}
    ]
    assert body["generationConfig"]["speechConfig"]["voiceConfig"]["prebuiltVoiceConfig"]["voiceName"] == "Algieba"


def test_invalid_key(isolated):
    secret, send = isolated
    secret.get_secret_value.return_value = {"SecretString": '{"api_key":" "}'}
    with pytest.raises(RuntimeError, match="전용 Google 키"):
        podcast.preview_wav("테스트", "Kore")
    send.assert_not_called()


def test_rate_limited(isolated):
    _, send = isolated
    send.side_effect = urllib.error.HTTPError("url", 429, "private", {}, io.BytesIO(b"private"))
    with pytest.raises(RuntimeError, match="429") as err:
        podcast.preview_wav("테스트", "Charon")
    assert "private" not in str(err.value)
    send.assert_called_once()


@pytest.mark.parametrize("audio,mime,finish", [
    (b"bad", "audio/wav", "STOP"), (bytes(5), "audio/L16", "STOP"),
    (bytes(8), "audio/L16;rate=8000", "STOP"), (bytes(8), "audio/L16", "MAX_TOKENS"),
    (google_tts._pcm_to_wav(bytes(32))[:-2], "audio/wav", "STOP"),
])
def test_no_partial_audio(audio, mime, finish, isolated):
    _, send = isolated
    send.side_effect = [response(audio, mime, finish)]
    with pytest.raises(RuntimeError):
        podcast.preview_wav("테스트", "Charon")
    send.assert_called_once()


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg 미설치")
def test_publish_mp3(isolated, monkeypatch):
    _, send = isolated
    send.side_effect = [response(google_tts._pcm_to_wav(bytes(24000)))]
    doc = "## PROVIDER\ngoogle\n\n## GOOGLE_VOICE\nAlgieba"
    monkeypatch.setattr(podcast, "get_voice_settings", lambda: podcast.parse_prompt_doc(doc))
    assert podcast.synthesize("테스트").startswith(b"ID3")
    send.assert_called_once()


def test_resume_requires_matching_voice_and_script(tmp_path, monkeypatch):
    path = Path(__file__).resolve().parents[1] / "podcast/pipeline.py"
    spec = importlib.util.spec_from_file_location("google_test_pipeline", path)
    pipeline = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(pipeline)
    monkeypatch.setattr(pipeline, "call_text", lambda *a, **k: pytest.fail("대본 재생성"))
    voice = Mock(return_value="Algieba")
    synth = Mock(return_value=b"audio")
    monkeypatch.setattr(podcast, "published_voice", voice)
    monkeypatch.setattr(podcast, "synthesize", synth)
    article = tmp_path / "article.txt"
    article.write_text("경제 소식")
    out = tmp_path / "example"
    out.mkdir()
    (out / "대본.md").write_text("첫 소식")
    (out / "팟캐스트.mp3").write_bytes(b"legacy")

    def run(**kwargs):
        return pipeline.run_article("example", str(article), tmp_path, **kwargs)

    assert run(script_only=True).name == "대본.md"
    voice.assert_not_called()
    assert run().read_bytes() == b"audio"
    run()
    synth.assert_called_once_with("첫 소식", google_voice="Algieba")
    voice.return_value = "Charon"
    run()
    (out / "대본.md").write_text("새 소식")
    run()
    assert synth.call_count == 3
    synth.assert_called_with("새 소식", google_voice="Charon")
