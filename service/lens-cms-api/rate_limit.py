"""공개 대화 API용 간단한 요청 제한 — 모델 호출 비용이 드는 비로그인 경로를 남용으로부터 지킨다.

프로세스 메모리 슬라이딩 윈도우다(워커가 여러 개면 워커별로 센다 — 정밀한 제한이 아니라 폭주 방지용).
IP 별 한도와 서버 전체 한도를 함께 건다.
"""
import threading
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Optional


class SlidingWindowLimiter:
    def __init__(self, per_key: int, total: int, window_seconds: float = 60.0):
        self.per_key = per_key
        self.total = total
        self.window = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._all: Deque[float] = deque()
        self._lock = threading.Lock()

    def allow(self, key: str, now: Optional[float] = None) -> bool:
        now = time.monotonic() if now is None else now
        cutoff = now - self.window
        with self._lock:
            while self._all and self._all[0] <= cutoff:
                self._all.popleft()
            hits = self._hits[key]
            while hits and hits[0] <= cutoff:
                hits.popleft()
            if not hits:
                self._hits.pop(key, None)
                hits = self._hits[key]
            if len(hits) >= self.per_key or len(self._all) >= self.total:
                return False
            hits.append(now)
            self._all.append(now)
            return True


def client_ip(forwarded_for: Optional[str], peer: Optional[str]) -> str:
    """CloudFront 가 붙인 X-Forwarded-For 의 마지막 값이 실제 접속자다(앞쪽 값은 요청자가 꾸밀 수 있다)."""
    if forwarded_for:
        parts = [p.strip() for p in forwarded_for.split(",") if p.strip()]
        if parts:
            return parts[-1]
    return peer or "unknown"
