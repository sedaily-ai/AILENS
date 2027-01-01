"""응답 캐시 — 같은 질문에 같은 근거 기사가 잡히면 모델을 다시 부르지 않고 저장한 답을 돌려준다(입력·출력 토큰 0).

- 키에 '근거 기사 지문'(제목·날짜·요지)을 넣는다. 새 기사가 들어와 근거가 바뀌면 키가 달라져 낡은 답이 나가지 않는다.
- 이어 묻기(대화 이력이 있는 질문)는 대화마다 맥락이 달라 캐시하지 않는다 — 첫 질문과 시작 칩('오늘 주요 뉴스 알려줘' 등)이 대상이다.
- 서버 프로세스 안의 메모리 캐시라 워커별로 따로 쌓이고 재시작하면 비워진다(단순함 우선, 공유 캐시는 트래픽을 본 뒤 결정).
"""
import copy
import hashlib
import re
import threading
import time
from collections import OrderedDict
from typing import Any, Dict, List, Optional


class TTLCache:
    def __init__(self, max_items: int = 500, ttl_seconds: float = 600.0):
        self._max, self._ttl = max_items, ttl_seconds
        self._data: "OrderedDict[str, tuple]" = OrderedDict()
        self._lock = threading.Lock()
        self.hits = 0
        self.misses = 0

    def get(self, key: str) -> Optional[Any]:
        with self._lock:
            item = self._data.get(key)
            if item is None or item[0] < time.time():
                self._data.pop(key, None)
                self.misses += 1
                return None
            self._data.move_to_end(key)
            self.hits += 1
            return copy.deepcopy(item[1])

    def set(self, key: str, value: Any) -> None:
        with self._lock:
            self._data[key] = (time.time() + self._ttl, copy.deepcopy(value))
            self._data.move_to_end(key)
            while len(self._data) > self._max:
                self._data.popitem(last=False)


def normalize(message: str) -> str:
    return re.sub(r"[\s?!.,~]+", "", message).lower()


def reply_key(message: str, persona: str, evidence: List[Dict[str, Any]]) -> str:
    fingerprint = "|".join(f"{e.get('title', '')}#{e.get('date', '')}#{e.get('note', '')}" for e in evidence)
    return hashlib.sha1(f"{persona}\n{normalize(message)}\n{fingerprint}".encode()).hexdigest()
