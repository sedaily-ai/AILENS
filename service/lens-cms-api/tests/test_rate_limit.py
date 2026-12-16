"""요청 제한 단위 테스트 (AWS·DB 미접속).

실행: cd service/lens-cms-api && python3 -m pytest tests/test_rate_limit.py -v
"""
from __future__ import annotations

import sys
from pathlib import Path

_DIR = Path(__file__).resolve().parents[1]
if str(_DIR) not in sys.path:
    sys.path.insert(0, str(_DIR))

import rate_limit  # noqa: E402


def test_per_key_limit_blocks_then_recovers_after_window():
    lim = rate_limit.SlidingWindowLimiter(per_key=2, total=100, window_seconds=60)
    assert lim.allow("a", now=0) and lim.allow("a", now=1)
    assert not lim.allow("a", now=2)
    assert lim.allow("b", now=2)  # 다른 이용자는 영향 없음
    assert lim.allow("a", now=61)  # 창이 지나면 풀림


def test_total_limit_applies_across_keys():
    lim = rate_limit.SlidingWindowLimiter(per_key=10, total=2, window_seconds=60)
    assert lim.allow("a", now=0) and lim.allow("b", now=0)
    assert not lim.allow("c", now=1)


def test_client_ip_uses_last_forwarded_value_not_spoofable_first():
    assert rate_limit.client_ip("1.1.1.1, 9.9.9.9", "127.0.0.1") == "9.9.9.9"
    assert rate_limit.client_ip(None, "127.0.0.1") == "127.0.0.1"
    assert rate_limit.client_ip("", None) == "unknown"
