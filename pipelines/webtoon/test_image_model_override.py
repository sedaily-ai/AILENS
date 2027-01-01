"""발행 파이프라인의 이미지 모델 고정(gpt_image)과 GPT Image 디스패치를 검사한다.
OpenAI·Bedrock 실제 호출 없음."""
import base64
import io
import json
import sys
import urllib.error
from pathlib import Path
from types import ModuleType

import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "common"))
import publishing  # noqa: E402
import webtoon_image  # noqa: E402


def _load_pipeline(monkeypatch, override: str | None):
    fake_openai = ModuleType("openai_client")
    fake_openai.get_client = lambda: None
    monkeypatch.setitem(sys.modules, "openai_client", fake_openai)
    if override is None:
        monkeypatch.delenv("WEBTOON_IMAGE_MODEL", raising=False)
    else:
        monkeypatch.setenv("WEBTOON_IMAGE_MODEL", override)
    return publishing.load_module(f"test_override_pipeline_{override}", HERE / "pipeline.py")


@pytest.mark.parametrize("override", [None, "", "gpt_image", "stale_value", "unknown"])
def test_publish_pipeline_always_uses_gpt_image(monkeypatch, override):
    """발행 파이프라인은 환경변수·발행 문서와 무관하게 GPT Image만 쓴다(스테이블 디퓨전은 폴백으로도 쓰지 않는다)."""
    mod = _load_pipeline(monkeypatch, override)
    assert mod._resolve_image_model() == "gpt_image"


def test_provider_config_is_gpt_image_only(monkeypatch):
    mod = _load_pipeline(monkeypatch, None)
    assert set(mod._PROVIDER_CONFIG) == {"gpt_image"}


class _FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def test_gpt_image_dispatch_uses_shared_prompt(monkeypatch):
    sent = {}

    def fake_urlopen(req, timeout):
        sent["body"] = json.loads(req.data)
        sent["auth"] = req.headers["Authorization"]
        payload = {"data": [{"b64_json": base64.b64encode(b"PNG").decode()}]}
        return _FakeResponse(json.dumps(payload).encode())

    monkeypatch.setattr("cost_hold.require_generation_enabled", lambda: None)  # 모의 전송만 사용
    monkeypatch.setattr(webtoon_image, "_gpt_image_key", "sk-test")
    monkeypatch.setattr("urllib.request.urlopen", fake_urlopen)

    image, faces = webtoon_image.generate_cut_image("", "A rocket on a pad.", "gpt_image")

    assert image == b"PNG" and faces is None
    assert sent["auth"] == "Bearer sk-test"
    assert sent["body"]["model"] == webtoon_image.GPT_IMAGE_MODEL
    assert sent["body"]["size"] == "1536x1024"
    assert sent["body"]["quality"] == "high"
    assert sent["body"]["prompt"].startswith("A rocket on a pad.")
    assert "Do NOT render any text" in sent["body"]["prompt"]


def test_gpt_image_moderation_maps_to_filter_error(monkeypatch):
    def fake_urlopen(req, timeout):
        raise urllib.error.HTTPError(req.full_url, 400, "Bad Request", {},
                                     io.BytesIO(b'{"error":{"code":"moderation_blocked"}}'))

    monkeypatch.setattr("cost_hold.require_generation_enabled", lambda: None)  # 모의 전송만 사용
    monkeypatch.setattr(webtoon_image, "_gpt_image_key", "sk-test")
    monkeypatch.setattr("urllib.request.urlopen", fake_urlopen)

    with pytest.raises(ValueError, match="Filter reason: prompt"):
        webtoon_image.generate_gpt_image_bytes("prompt")
