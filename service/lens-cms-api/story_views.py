"""타임머신 '그 시절 이야기'를 읽은 사람 수와, 홈에 하루 한 편 올릴 인기 이야기.

이야기마다 하루에 한 사람을 한 번만 센다. 최근 7일(어제까지) 많이 읽힌 순서에서 최근 3일 동안 홈에 나온 이야기를 빼고 고르므로
인기 순위가 그대로여도 홈의 이야기는 날마다 바뀐다. 고른 결과는 적어 두어 하루 동안 바뀌지 않는다.
워커 2개가 함께 쓰는 SQLite 파일이다(guest_quota와 같은 방식). 사람을 가르는 값은 해시로만, 그날 하루만 둔다.
"""
from __future__ import annotations

import hashlib
import logging
import os
import sqlite3
from contextlib import closing
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

# service/frontend 의 curations.ts 와 같은 목록. 프론트 테스트(homeStory.test.ts)가 두 목록이 같은지 검사한다.
STORY_IDS = frozenset({
    "cur-christmas", "cur-car", "cur-seoul", "cur-ai", "cur-snack", "cur-seollal", "cur-chuseok", "cur-baseball",
    "cur-books", "cur-movies", "cur-drama", "cur-baduk", "cur-ramen", "cur-busan",
    "team-kia", "team-samsung", "team-doosan", "team-lg", "team-lotte", "team-ssg", "team-hanwha",
})
WINDOW_DAYS = 7
REST_DAYS = 3
MIN_READERS = 3  # 한두 명이 읽은 것을 인기라고 하지 않는다.
# 재부팅에 지워지는 /tmp와 배포 때 바뀌는 앱 폴더를 피해 홈 폴더에 둔다.
_PATH = os.environ.get("LENS_STORY_VIEWS_PATH") or str(Path.home() / ".lens-story-views.sqlite3")
_KST = timezone(timedelta(hours=9))


def _today() -> date:
    return datetime.now(_KST).date()


def _connect() -> sqlite3.Connection:
    con = sqlite3.connect(_PATH, timeout=5, isolation_level=None)
    con.execute("CREATE TABLE IF NOT EXISTS story_reader (day TEXT, story TEXT, who TEXT, PRIMARY KEY (day, story, who))")
    con.execute("CREATE TABLE IF NOT EXISTS story_views (day TEXT, story TEXT, readers INTEGER NOT NULL, PRIMARY KEY (day, story))")
    con.execute("CREATE TABLE IF NOT EXISTS story_pick (day TEXT PRIMARY KEY, story TEXT NOT NULL)")
    return con


def record(story: str, ip: str, agent: str) -> None:
    """이야기를 읽은 사람을 센다. 기록하지 못해도 읽기에는 영향이 없으므로 로그만 남긴다."""
    today = _today()
    day = today.isoformat()
    who = hashlib.sha256(f"lens-story:{day}:{ip}:{agent}".encode()).hexdigest()
    try:
        with closing(_connect()) as con:
            con.execute("BEGIN IMMEDIATE")
            added = con.execute("INSERT OR IGNORE INTO story_reader VALUES (?,?,?)", (day, story, who)).rowcount
            if added:
                con.execute("INSERT INTO story_views VALUES (?,?,1) ON CONFLICT(day, story) DO UPDATE SET readers = readers + 1", (day, story))
            con.execute("DELETE FROM story_reader WHERE day < ?", (day,))
            con.execute("DELETE FROM story_views WHERE day < ?", ((today - timedelta(days=60)).isoformat(),))
            con.execute("COMMIT")
    except sqlite3.Error:
        logger.exception("[story-views] 읽은 수를 기록하지 못했다")


def pick() -> Optional[str]:
    """오늘 홈에 올릴 인기 이야기. 아직 충분히 읽힌 이야기가 없으면 None."""
    today = _today()
    day = today.isoformat()
    try:
        with closing(_connect()) as con:
            con.execute("BEGIN IMMEDIATE")  # 두 워커가 동시에 다른 이야기를 고르지 않게 한다.
            row = con.execute("SELECT story FROM story_pick WHERE day = ?", (day,)).fetchone()
            if row is None:
                row = con.execute(
                    "SELECT story FROM story_views WHERE day >= ? AND day < ? AND story NOT IN (SELECT story FROM story_pick WHERE day >= ?)"
                    " GROUP BY story HAVING SUM(readers) >= ? ORDER BY SUM(readers) DESC, story LIMIT 1",
                    ((today - timedelta(days=WINDOW_DAYS)).isoformat(), day, (today - timedelta(days=REST_DAYS)).isoformat(), MIN_READERS),
                ).fetchone()
                if row:
                    con.execute("INSERT INTO story_pick VALUES (?,?)", (day, row[0]))
            con.execute("COMMIT")
            return row[0] if row else None
    except sqlite3.Error:
        logger.exception("[story-views] 인기 이야기를 고르지 못했다")
        return None
