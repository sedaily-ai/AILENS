"""GPT Image 응답 usage 기록 시험 (2026-12-09). 네트워크·시크릿 없이 urlopen 을 가짜로 바꾼다."""
import base64
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import webtoon_image as W  # noqa: E402

_LINE = re.compile(r"\[openai image usage\] model=(\S+) quality=(\S+) size=(\S+) in_text=(\d+) in_image=(\d+) cached=(\d+) out=(\d+) usd=([\d.]+)")


def test_usage_line_prices_tokens():
    line = W._gpt_image_usage_line({
        "input_tokens": 300, "output_tokens": 6000,
        "input_tokens_details": {"text_tokens": 300, "image_tokens": 0, "cached_tokens": 100},
    })
    m = _LINE.search(line)
    assert m, line
    assert m.group(1) == W.GPT_IMAGE_MODEL and m.group(2) == W.GPT_IMAGE_QUALITY
    # 텍스트 200×$5 + 캐시 100×$1.25 + 출력 6000×$30, 1M 토큰당
    assert float(m.group(8)) == round((200 * 5 + 100 * 1.25 + 6000 * 30) / 1e6, 4)


def test_usage_line_without_details_uses_input_tokens():
    m = _LINE.search(W._gpt_image_usage_line({"input_tokens": 50, "output_tokens": 1000}))
    assert m and m.group(4) == "50" and m.group(7) == "1000"


def test_missing_usage_is_logged_not_failed():
    assert W._gpt_image_usage_line(None).endswith("usage=none")


def test_generate_prints_usage_and_returns_png(monkeypatch, capsys):
    payload = {
        "data": [{"b64_json": base64.b64encode(b"PNG").decode()}],
        "usage": {"input_tokens": 10, "output_tokens": 20, "input_tokens_details": {"text_tokens": 10}},
    }

    class _Res(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    monkeypatch.setattr("cost_hold.require_generation_enabled", lambda: None)  # 모의 전송만 사용
    monkeypatch.setattr(W, "_get_gpt_image_key", lambda: "k")
    monkeypatch.setattr(urllib.request, "urlopen", lambda req, timeout: _Res(json.dumps(payload).encode()))
    assert W.generate_gpt_image_bytes("prompt") == b"PNG"
    m = _LINE.search(capsys.readouterr().out)
    assert m and m.group(4) == "10" and m.group(7) == "20"
