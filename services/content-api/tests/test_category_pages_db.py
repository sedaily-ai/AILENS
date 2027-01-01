"""별도 로컬 PostgreSQL의 임시 테이블만 사용한다."""
import os
import sys
from contextlib import contextmanager
from datetime import date
from pathlib import Path
from unittest.mock import MagicMock

import psycopg2
from psycopg2.extras import RealDictCursor
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.modules.setdefault("db", MagicMock())
import cms_category_repo as repo  # noqa: E402


@pytest.fixture
def category_db(monkeypatch):
    port = os.getenv("LENS_CATEGORY_TEST_PORT")
    if not port:
        pytest.skip("별도 로컬 PostgreSQL 포트가 필요합니다.")
    conn = psycopg2.connect(host="127.0.0.1", port=int(port), dbname="lens",
                            user="postgres", password=os.environ["LENS_PG_PASSWORD"])
    try:
        @contextmanager
        def cursor():
            with conn, conn.cursor(cursor_factory=RealDictCursor) as cur:
                yield cur
        monkeypatch.setattr(repo, "get_cursor", cursor)
        with cursor() as cur:
            cur.execute("""
                CREATE TEMP TABLE publications (
                    id bigint PRIMARY KEY, slug text UNIQUE, title text, subtitle text,
                    status text, deleted_at timestamptz, published_at timestamptz,
                    cover_image_url text, admin_extra jsonb
                );
                INSERT INTO publications
                SELECT i, i::text, '기사', NULL, 'published', NULL,
                       '2026-12-22 00:00+09'::timestamptz - (i/2) * interval '1 hour',
                       CASE WHEN i % 4 = 0 THEN 'photo' END,
                       jsonb_build_object('body_inline', jsonb_build_object('category',
                           CASE WHEN i%2=0 THEN '증시' ELSE '시그널' END,
                           'subcategory',CASE WHEN i%2=0 THEN '국내증시' END))
                FROM generate_series(1, 1021) AS i;
                UPDATE publications SET status='draft' WHERE id=2;
                UPDATE publications SET deleted_at=now() WHERE id=3;
                UPDATE publications SET published_at=NULL WHERE id=5;
            """)
        yield cursor
    finally:
        conn.close()


def test_deep_pages_and_tied_timestamps(category_db):
    first = repo.category_page("시그널", None, None, None, 1, 20)
    assert first["total"] == 1014
    assert [i["id"] for i in first["featured"]] == ["4", "8", "12", "16"]
    assert first["subcategories"] == ["국내증시"]
    assert [i["id"] for i in first["items"][:3]] == ["1", "7", "6"]
    second = repo.category_page("시그널", None, None, None, 2, 20)
    assert not second["featured"] and first["rail"] == second["rail"]
    assert len({r["id"] for r in first["items"] + first["featured"] + second["items"]}) == 44
    last = repo.category_page("시그널", None, None, None, 999999, 20)
    assert last["page"] == 51 and len(last["items"]) == 14
    assert last["items"][-1]["id"] == "1020"


def test_filters_kst_and_rail(category_db):
    d = date(2026, 12, 21)
    result = repo.category_page("시그널", "국내증시", d, d, 1, 50)
    assert result["total"] == 23 and not result["featured"]
    assert {i["date"] for i in result["items"]} == {d.isoformat()}
    assert result["items"][-1]["id"] == "48"
    empty = repo.category_page("시그널", "국내증시", date.min, date.min, 1, 50)
    assert not empty["items"] and empty["rail"] == result["rail"]


def test_reclassification_and_sparse_photos(category_db):
    with category_db() as cur:
        cur.execute("""UPDATE publications SET admin_extra =
            jsonb_set(admin_extra, '{body_inline,category}', '"금융·정책"') WHERE id BETWEEN 6 AND 16""")
    result = repo.category_page("금융", None, None, None, 1, 100)
    assert len(result["featured"]) == 1 and len(result["items"]) == 10
    assert repo.category_page("시그널", None, None, None, 1, 20)["total"] == 1003
