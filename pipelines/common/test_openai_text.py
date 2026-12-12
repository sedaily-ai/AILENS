"""OpenAI 텍스트 대체 경로 검사: 기본 꺼짐, 별칭별 선택, 실패 시 Bedrock 폴백."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import bedrock_client as B  # noqa: E402
import bedrock_models as M  # noqa: E402
import openai_text as O  # noqa: E402


class _FakeBedrock:
    def __init__(self):
        self.calls = 0

    def converse(self, **kw):
        self.calls += 1
        return {"usage": {}, "output": {"message": {"content": [{"text": "bedrock"}]}}}


def _setup(monkeypatch):
    fake = _FakeBedrock()
    monkeypatch.setattr(B, "_get_client", lambda: fake)
    return fake


def test_model_map_parsing(monkeypatch):
    monkeypatch.setenv("TEXT_OPENAI_MODELS", " podcast_sonnet5 = m1 ,bad, letters_sonnet5=m2,=x")
    assert O.model_map() == {"podcast_sonnet5": "m1", "letters_sonnet5": "m2"}
    assert O.openai_model_for("podcast_sonnet5") == "m1"
    assert O.openai_model_for("video_sonnet5") is None
    monkeypatch.setenv("TEXT_OPENAI_MODELS", "*=all")
    assert O.openai_model_for("video_sonnet5") == "all"
    assert O.openai_model_for(None) is None


def test_alias_lookup(monkeypatch):
    assert B._alias_of(M.profile_arn("podcast_sonnet5")) == "podcast_sonnet5"
    assert B._alias_of("arn:aws:bedrock:us-east-1:1:application-inference-profile/zzz") is None


def test_default_off_uses_bedrock(monkeypatch):
    monkeypatch.delenv("TEXT_OPENAI_MODELS", raising=False)
    fake = _setup(monkeypatch)
    monkeypatch.setattr(O, "call", lambda *a, **k: (_ for _ in ()).throw(AssertionError("OpenAI 호출되면 안 됨")))
    assert B.call_text("s", "u", model=M.profile_arn("podcast_sonnet5")) == "bedrock"
    assert fake.calls == 1


def test_mapped_alias_goes_to_openai(monkeypatch):
    monkeypatch.setenv("TEXT_OPENAI_MODELS", "podcast_sonnet5=gpt-x")
    fake = _setup(monkeypatch)
    seen = {}

    def fake_call(system, user, model, max_tokens, prefix):
        seen.update(model=model, max_tokens=max_tokens, prefix=prefix)
        return "openai"

    monkeypatch.setattr(O, "call", fake_call)
    assert B.call_text("s", "u", model=M.profile_arn("podcast_sonnet5"), max_tokens=123, cached_user_prefix="p") == "openai"
    assert seen == {"model": "gpt-x", "max_tokens": 123, "prefix": "p"}
    assert fake.calls == 0
    # 다른 포맷은 그대로 Bedrock
    assert B.call_text("s", "u", model=M.profile_arn("letters_sonnet5")) == "bedrock"
    assert fake.calls == 1


def test_openai_failure_falls_back(monkeypatch):
    monkeypatch.setenv("TEXT_OPENAI_MODELS", "*=gpt-x")
    fake = _setup(monkeypatch)

    def boom(*a, **k):
        raise RuntimeError("403 model_not_found")

    monkeypatch.setattr(O, "call", boom)
    assert B.call_text("s", "u", model=M.profile_arn("video_sonnet5")) == "bedrock"
    assert fake.calls == 1


def test_usage_line_with_and_without_price(monkeypatch):
    u = {"input_tokens": 1000, "output_tokens": 200, "input_tokens_details": {"cached_tokens": 400},
         "output_tokens_details": {"reasoning_tokens": 0}}
    assert "usd=?" in O.usage_line("unknown", u)
    monkeypatch.setitem(O.PRICES, "m", {"in": 1.0, "cached_in": 0.1, "out": 10.0})
    # (600*1 + 400*0.1 + 200*10) / 1e6 = 0.00264
    assert "usd=0.0026" in O.usage_line("m", u)
