"""공개 분류별 기사 페이지. 렌디션을 조인하지 않아 같은 발행물이 두 번 나오지 않는다."""
from datetime import date
from typing import Optional

from cms_posts_repo import LENS_CARD_COLUMNS, lens_cards
from db import get_cursor

# lens_schema_v1.59의 부분 인덱스와 같은 표현식. 이전 분류명도 같은 정렬 순서에 포함한다.
_TOPIC = """CASE admin_extra #>> '{body_inline,category}'
    WHEN '증시' THEN '시그널'
    WHEN '금융·정책' THEN '금융'
    ELSE left(admin_extra #>> '{body_inline,category}', 64) END"""
_SUB = "left(admin_extra #>> '{body_inline,subcategory}', 64)"
_PUBLIC = f"""status = 'published' AND deleted_at IS NULL AND published_at IS NOT NULL
    AND ({_TOPIC}) = %s"""
_ORDER = "ORDER BY published_at DESC, publications.id DESC"
_PHOTO = """(NULLIF(cover_image_url, '') IS NOT NULL
    OR NULLIF(admin_extra #>> '{body_inline,photo_image_url}', '') IS NOT NULL)"""


def _cards(cur, where, params, limit, offset=0):
    # 깊은 쪽에서도 해당 쪽의 행만 JSON에서 사진과 요약을 추출한다.
    cur.execute(f"""
        SELECT {LENS_CARD_COLUMNS}
        FROM publications
        JOIN (
            SELECT id FROM publications WHERE {where}
            {_ORDER} LIMIT %s OFFSET %s
        ) AS picked USING (id)
        {_ORDER}
    """, [*params, limit, offset])
    return lens_cards(cur.fetchall())


def category_page(topic: str, sub: Optional[str], start: Optional[date], end: Optional[date],
                  page: int, size: int) -> dict:
    with get_cursor() as cur:
        # 발행 중에도 총 개수와 대표·목록은 같은 스냅샷으로 읽는다.
        cur.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        cur.execute("SET LOCAL statement_timeout = '1500ms'")
        # 하위 탭은 인덱스에서 다음 값으로 건너뛴다. GROUP BY는 분류 전체의 JSON을 풀어 읽는다.
        where, params = _PUBLIC, [topic]
        if sub is not None:
            where += f" AND {_SUB} = %s"
            params.append(sub)
        list_where, list_params = where, list(params)
        if start is not None and end is not None:
            list_where += """ AND published_at >= %s::date::timestamp AT TIME ZONE 'Asia/Seoul'
                              AND published_at < (%s::date + 1)::timestamp AT TIME ZONE 'Asia/Seoul'"""
            list_params.extend([start, end])
        cur.execute(f"""
            WITH RECURSIVE tabs(sub) AS (
                (SELECT {_SUB} FROM publications WHERE {_PUBLIC} AND {_SUB} IS NOT NULL
                 ORDER BY 1 LIMIT 1)
                UNION ALL
                SELECT next_tab.sub FROM tabs
                CROSS JOIN LATERAL (
                    SELECT {_SUB} AS sub FROM publications
                    WHERE {_PUBLIC} AND {_SUB} > tabs.sub ORDER BY 1 LIMIT 1
                ) AS next_tab
            )
            SELECT ARRAY(SELECT sub FROM tabs) AS tabs,
                   (SELECT count(*) FROM publications WHERE {list_where}) AS total
        """, [topic, topic, *list_params])
        stats = cur.fetchone()
        total = stats["total"]

        # 최신 글은 기간 필터와 무관하다. 첫 쪽 밖에서도 대표 기사를 목록에서 제외한다.
        rail = _cards(cur, where, params, 10) if total or start else []
        featured = []
        if start is None and sub is None and total:
            photos = [c for c in rail if c["photo_image_url"] or c["cover_image_url"]][:4]
            if len(photos) < 4 and total > len(rail):
                photos = _cards(cur, f"{where} AND {_PHOTO}", params, 4)
            featured = photos if len(photos) == 4 else photos[:1]
            if featured:
                list_where += " AND NOT (slug = ANY(%s))"
                list_params.append([c["id"] for c in featured])
                total -= len(featured)

        current = min(page, max(1, (total + size - 1) // size))
        items = _cards(cur, list_where, list_params, size, (current - 1) * size) if total else []
        return {
            "items": items, "featured": featured if current == 1 else [], "rail": rail,
            "subcategories": stats["tabs"], "total": total, "page": current,
        }
