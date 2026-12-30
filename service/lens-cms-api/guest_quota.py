"""로그인하지 않은 방문자의 무료 질문 횟수 — 기기마다 3번까지 답하고 그 뒤에는 로그인을 받는다.

워커가 2개라 메모리로 세면 워커마다 따로 세게 된다. 서버가 한 대이므로 두 워커가 함께 쓰는 SQLite 파일에 적는다.
기기 값은 브라우저가 만든 것이라 지우면 새 기기로 보인다. 그래서 IP별·서버 전체 하루 한도를 함께 걸어 모델 비용의 상한을 둔다.
기기 값과 IP는 해시로만 저장한다. 파일을 쓸 수 없으면 무료 질문을 열지 않는다(로그인 요구).
"""
from __future__ import annotations

import hashlib
import logging
import os
import re
import sqlite3
import tempfile
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, List, Optional, Tuple

logger = logging.getLogger(__name__)

FREE_QUESTIONS = 3
IP_DAILY = 60  # 회사·학교처럼 여러 명이 한 IP를 쓰는 곳을 고려한 값
TOTAL_DAILY = 1000
_PATH = os.environ.get("LENS_GUEST_QUOTA_PATH") or str(Path(tempfile.gettempdir()) / "lens-guest-quota.sqlite3")
_GUEST_ID = re.compile(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")
_KST = timezone(timedelta(hours=9))


def valid_guest_id(raw: Any) -> Optional[str]:
    """브라우저가 만든 기기 UUID만 받는다."""
    return raw if isinstance(raw, str) and _GUEST_ID.fullmatch(raw) else None


def _hash(kind: str, value: str) -> str:
    return hashlib.sha256(f"lens-guest-chat:{kind}:{value}".encode()).hexdigest()


def _limits(guest_id: str, ip: str, day: str) -> List[Tuple[str, str, int]]:
    # 기기 횟수는 날짜가 바뀌어도 이어진다(day를 비워 둔다).
    return [(_hash("device", guest_id), "", FREE_QUESTIONS), (_hash("ip", ip), day, IP_DAILY), ("total", day, TOTAL_DAILY)]


def _connect() -> sqlite3.Connection:
    con = sqlite3.connect(_PATH, timeout=5, isolation_level=None)
    con.execute("CREATE TABLE IF NOT EXISTS guest_usage (key TEXT, day TEXT, used INTEGER NOT NULL, PRIMARY KEY (key, day))")
    return con


def take(guest_id: str, ip: str) -> Optional[Tuple[int, str]]:
    """질문 한 번을 쓴다. (남은 횟수, 센 날짜)를 돌려준다. 이 기기가 이미 다 썼으면 남은 횟수가 -1, 하루 한도에 걸렸거나 셀 수 없으면 None."""
    day = datetime.now(_KST).date().isoformat()
    limits = _limits(guest_id, ip, day)
    try:
        with closing(_connect()) as con:
            con.execute("BEGIN IMMEDIATE")  # 확인과 증가 사이에 다른 워커가 끼어들지 못하게 한다. 커밋 전에 닫히면 되돌아간다.
            rows = [con.execute("SELECT used FROM guest_usage WHERE key=? AND day=?", (key, d)).fetchone() for key, d, _ in limits]
            used = [row[0] if row else 0 for row in rows]
            if used[0] >= FREE_QUESTIONS:
                return -1, day
            if any(n >= cap for n, (_, _, cap) in zip(used, limits)):
                logger.warning("[guest-quota] 하루 한도 도달 ip=%d total=%d", used[1], used[2])
                return None
            con.executemany("INSERT INTO guest_usage VALUES (?,?,1) ON CONFLICT(key, day) DO UPDATE SET used = used + 1", [(k, d) for k, d, _ in limits])
            con.execute("DELETE FROM guest_usage WHERE day <> '' AND day < ?", (day,))
            con.execute("COMMIT")
            return FREE_QUESTIONS - used[0] - 1, day
    except sqlite3.Error:
        logger.exception("[guest-quota] 횟수를 기록하지 못해 로그인을 요구한다")
        return None


def give_back(guest_id: str, ip: str, day: str) -> None:
    """답을 만들지 못했으면 쓴 횟수를 돌려준다."""
    try:
        with closing(_connect()) as con:
            con.execute("BEGIN IMMEDIATE")
            con.executemany("UPDATE guest_usage SET used = MAX(used - 1, 0) WHERE key=? AND day=?", [(k, d) for k, d, _ in _limits(guest_id, ip, day)])
            con.execute("COMMIT")
    except sqlite3.Error:
        logger.exception("[guest-quota] 횟수를 돌려주지 못했다")
