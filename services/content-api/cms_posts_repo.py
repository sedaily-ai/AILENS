"""cms_posts 공개 조회 — 상시 서버(psycopg2 커넥션 풀) 버전.

services/user-api/clients/cms_posts_pg_client.py(Lambda·pg8000)와 쿼리·로직은
동일하다 — 드라이버만 psycopg2로 바꾸고(진짜 커넥션 풀 사용 가능),
RealDictCursor가 dict를 직접 돌려주므로 _dictfetchall/_dictfetchone 같은
수동 변환 헬퍼가 필요 없다.

v1.20: Lambda+RDS 조합(호출마다 새 커넥션, VPC 붙이면 NAT/엔드포인트 필요)의
근본 문제를 피하기 위해 상시 프로세스로 이전(docs/architecture/db-changelog/
postgres/v1.20 참조).
"""
from __future__ import annotations

import re
from datetime import timedelta, timezone
from typing import Any, Dict, List, Optional

from db import get_cursor

# 2026-09-29 발견(스크린샷으로 사용자 신고 — /lens 페이지 "다른 이슈"에서
# 오늘 오전에 발행된 글이 "어제" 날짜로 묶임) — Postgres 세션 타임존이
# UTC라, published_at(timestamptz)을 그냥 .date()하면 UTC 달력일이 나온다.
# 한국 독자 기준 "오늘"은 KST 달력일인데, 00:00~08:59 KST에 발행된 글은
# 전부 UTC로는 여전히 전날이라 매일 그 시간대 글이 하루 밀려 보였다.
_KST = timezone(timedelta(hours=9))

_FORMAT_TO_CHANNEL = {
    "webtoon": "webtoon",
    "video": "video",
    "podcast": "home_player",
    "letter": "letters",
}
_CHANNEL_TO_FORMAT = {v: k for k, v in _FORMAT_TO_CHANNEL.items()}
_FORMAT_TO_LENS_LABEL = {
    "letter": "레터",
    "webtoon": "웹툰",
    "podcast": "팟캐스트",
    "video": "영상",
}
# 프론트(LensPreviewSection.tsx 등, shared/constants/lensPerspectives.ts)가
# lenses 배열을 label 문자열이 아니라 **배열 인덱스로** 포맷 카드에 매핑한다
# — "레터→웹툰→팟캐스트→영상 고정 순서"가 계약이라는 전제(라벨 문자열
# 매칭은 admin에서 라벨 텍스트가 바뀌면 조용히 깨진다는 이유로 의도적으로
# 피함, 프론트 주석 참조). v1.30까지는 renditions를 그냥 id(삽입 순서)로
# 반환해 이 계약을 어기고 있었다 — 예: "영상" 렌디션이 "레터"보다 먼저
# 생성된 글은 배열이 [영상, 웹툰, 팟캐스트]로 나가 첫 카드가 "레터"로
# 잘못 라벨링되고 "영상" 옵션 자체가 사라져 보였다(v1.31에서 발견·수정).
_CANONICAL_FORMAT_ORDER = "CASE r.format WHEN 'letter' THEN 0 WHEN 'webtoon' THEN 1 WHEN 'podcast' THEN 2 WHEN 'video' THEN 3 ELSE 4 END"


def _row_to_post(row: Dict[str, Any]) -> Dict[str, Any]:
    channel = row.get("channel")
    body_inline: Dict[str, Any] = {
        "body": row.get("body_paragraphs") or [],
        "images": row.get("images") or [],
        "key_points": [],
        "keywords": [],
        "lenses": [],
    }
    media_embed_url = None
    if channel == "video" and row.get("video_url"):
        body_inline["video_url"] = row["video_url"]
    elif channel == "home_player" and row.get("video_url"):
        media_embed_url = row["video_url"]
    if row.get("transcript"):
        body_inline["transcript"] = row["transcript"]

    return {
        "id": str(row["publication_id"]),
        "headline": row.get("title") or "",
        "subtitle": row.get("subtitle"),
        "slug": row["slug"],
        "channel": channel,
        "channels": [channel] if channel else [],
        "status": row.get("status"),
        "cover_image_url": row.get("cover_image_url"),
        # media_assets.thumbnail_url — 실제 영상 프레임 캡처용 컬럼(v1.30에서
        # 읽기 경로에 연결). 쓰기 경로(admin_posts_repo.py)가 아직 이 값을
        # 채운 적이 없어(관리자 화면에 입력란 자체가 없음) 현재는 항상
        # None이지만, 나중에 파이프라인/관리자 화면이 채우기 시작하면 이
        # 읽기 경로가 이미 준비돼 있도록 미리 연결해 둔다.
        "media_thumbnail_url": row.get("media_thumbnail_url"),
        "source_url": row.get("source_url"),
        "media_embed_url": media_embed_url,
        "publish_date": row["published_at"].astimezone(_KST).date().isoformat() if row.get("published_at") else None,
        "published_at": row["published_at"].isoformat() if row.get("published_at") else None,
        "created_at": row["created_at"].isoformat() if row.get("created_at") else None,
        "updated_at": row["updated_at"].isoformat() if row.get("updated_at") else None,
        "display_order": None,
        "editor_id": None,
        "closing_line": None,
        "body_inline": body_inline,
        "is_cms": True,
    }


_BASE_SELECT = """
    SELECT
        p.id AS publication_id, p.slug, p.title, p.subtitle, p.cover_image_url,
        p.source_url, p.status, p.published_at, p.created_at, p.updated_at,
        p.admin_extra,
        r.format,
        ma.file_url AS video_url, ma.thumbnail_url AS media_thumbnail_url, ma.transcript,
        (
            SELECT jsonb_agg(jsonb_build_object('url', wp.image_url, 'caption', wp.dialogue) ORDER BY wp.position)
            FROM webtoon_panels wp WHERE wp.rendition_id = r.id
        ) AS images_json,
        (
            SELECT jsonb_agg(rb.content ORDER BY rb.position)
            FROM rendition_blocks rb WHERE rb.rendition_id = r.id
        ) AS body_json
    FROM publications p
    LEFT JOIN renditions r ON r.publication_id = p.id AND r.format = %s
    LEFT JOIN media_assets ma ON ma.rendition_id = r.id
"""

# 목록 전용 가벼운 SELECT(2026-11-03) — webtoon·video·home_player 목록만 쓴다.
# _BASE_SELECT는 글마다 웹툰 컷 전부와 본문 블록 전부를 jsonb_agg로 묶는데, 목록 shaper는
# 웹툰 첫 컷(cover_image_url이 비었을 때 폴백, shape_webtoon)만 읽고 나머지는 버린다
# (shape_webtoon_summary가 panels를 비우고, shape_video·shape_home_player_summary는 둘 다 안 읽음).
# Database Insights 상위 SQL 1위가 이 묶음이었고(limit=1000 요청 3종이 같은 초에 몰림),
# 그래서 첫 컷 1개만 가져오고 본문은 가져오지 않는다. letters 목록은 본문을 쓰므로 _BASE_SELECT 그대로.
_LIST_SELECT = """
    SELECT
        p.id AS publication_id, p.slug, p.title, p.subtitle, p.cover_image_url,
        p.source_url, p.status, p.published_at, p.created_at, p.updated_at,
        p.admin_extra,
        r.format,
        ma.file_url AS video_url, ma.thumbnail_url AS media_thumbnail_url, ma.transcript,
        (
            SELECT jsonb_build_array(jsonb_build_object('url', wp.image_url, 'caption', wp.dialogue))
            FROM webtoon_panels wp
            WHERE wp.rendition_id = r.id AND wp.image_url IS NOT NULL AND wp.image_url <> ''
            ORDER BY wp.position
            LIMIT 1
        ) AS images_json,
        NULL::jsonb AS body_json
    FROM publications p
    LEFT JOIN renditions r ON r.publication_id = p.id AND r.format = %s
    LEFT JOIN media_assets ma ON ma.rendition_id = r.id
"""
_LIGHT_LIST_CHANNELS = ("webtoon", "video", "home_player")

_LENS_RENDITIONS_SELECT = """
    SELECT r.format,
           ma.file_url AS media_url, ma.thumbnail_url, ma.transcript,
           (SELECT jsonb_agg(jsonb_build_object('url', wp.image_url, 'caption', wp.dialogue) ORDER BY wp.position)
            FROM webtoon_panels wp WHERE wp.rendition_id = r.id) AS images_json,
           (SELECT jsonb_agg(rb.content ORDER BY rb.position)
            FROM rendition_blocks rb WHERE rb.rendition_id = r.id) AS body_json
    FROM renditions r
    LEFT JOIN media_assets ma ON ma.rendition_id = r.id
    WHERE r.publication_id = %s
    ORDER BY {order}
""".format(order=_CANONICAL_FORMAT_ORDER)


def _lens_extra_by_label(admin_extra: Optional[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    """admin_extra.body_inline.lenses[] 를 label로 색인한다 — bullets/
    question은 renditions/rendition_blocks 스키마에 저장할 자리가 없어
    admin_extra JSONB에만 남아있다(_apply_admin_extra의 category/
    paper_section 등과 같은 이유·같은 패턴, 2026-09-10 발견·수정 —
    "30초 핵심" 카드가 항상 빈 배열이라 렌더 안 되던 버그)."""
    extra = admin_extra or {}
    lenses = (extra.get("body_inline") or {}).get("lenses") or []
    return {item["label"]: item for item in lenses if item.get("label")}


def _images_with_caption_flags(images: list, source_images: list) -> list:
    """정규화 테이블에 없는 표시 옵션은 같은 URL의 admin_extra에서 복원한다."""
    text_urls = {img.get("url") for img in source_images if isinstance(img, dict) and img.get("text_caption") is True}
    panels = [{**img, **({"text_caption": True} if img.get("url") in text_urls else {})} for img in images]
    # 첫 컷의 퀴즈와 효과음은 발행 당시의 8컷 순서에만 대응한다.
    if (len(panels) == len(source_images) == 8
            and all(isinstance(src, dict) and src.get("url") == img.get("url")
                    and src.get("caption") == img.get("caption") and img.get("text_caption")
                    for src, img in zip(source_images, panels))):
        episode = source_images[0].get("penguin")
        if isinstance(episode, dict):
            panels[0]["penguin"] = episode
    return panels


def _fetch_lens_items(cur, pub_id: int, admin_extra: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
    extra_by_label = _lens_extra_by_label(admin_extra)
    cur.execute(_LENS_RENDITIONS_SELECT, (pub_id,))
    items = []
    for row in cur.fetchall():
        fmt = row["format"]
        label = _FORMAT_TO_LENS_LABEL.get(fmt, fmt or "")
        extra_item = extra_by_label.get(label) or {}
        items.append({
            "label": label,
            "format": fmt,
            "question": extra_item.get("question") or "",
            "bullets": [b for b in (extra_item.get("bullets") or []) if b],
            # 2026-09-11 — 본문 핵심 용어 하이라이트용(term+explain 쌍).
            # bullets/question과 같은 이유로 admin_extra에만 있다.
            "keywords": [
                k for k in (extra_item.get("keywords") or [])
                if k.get("term") and k.get("explain")
            ],
            "paragraphs": row.get("body_json") or [],
            # 본문은 정규화된 문단을 사용하고, 시각 자료의 문단 일치는 상세 응답에서 검사한다.
            **({key: extra_item[key] for key in ("visuals", "inline_focus", "panels", "panel_digest") if key in extra_item}
               if fmt == "letter" else {}),
            "images": _images_with_caption_flags(row.get("images_json") or [], extra_item.get("images") or []),
            "video_url": row["media_url"] if fmt == "video" else None,
            "thumbnail_url": row.get("thumbnail_url"),
            "media_url": row["media_url"] if fmt == "podcast" else None,
            "transcript": row.get("transcript"),
        })
    return items


def _apply_admin_extra(post: Dict[str, Any], admin_extra: Optional[Dict[str, Any]]) -> None:
    """모든 채널 공통 메타데이터(category/paper_section/photo_image_url/
    display_order/editor_id) — 정규화 테이블(renditions 등)엔 자리가 없고
    admin_extra JSONB에만 있다. v1.29에서 lens 채널만 먼저 발견·수정(공개
    읽기 경로가 이 병합을 안 해서 "지면 특별 코너" 4탭 전부 빈 상태로
    보이던 버그) — v1.30에서 letters/webtoon/video/home_player도 같은
    문제라는 게 드러나(예: "영상으로 보는 이슈" 카드가 photo_image_url
    대신 웹툰 컷 이미지가 들어있는 cover_image_url로 항상 폴백) 전 채널로
    일반화했다."""
    extra = admin_extra or {}
    extra_body = extra.get("body_inline") or {}
    if post["body_inline"].get("images"):
        post["body_inline"]["images"] = _images_with_caption_flags(post["body_inline"]["images"], extra_body.get("images") or [])
    if "my_lens_card" in extra_body:
        post["body_inline"]["my_lens_card"] = extra_body["my_lens_card"]
    post["body_inline"]["category"] = extra_body.get("category")
    # 하위 카테고리(2026-10-01 신설) — category와 같은 자리, 같은 병합 규칙.
    post["body_inline"]["subcategory"] = extra_body.get("subcategory")
    post["body_inline"]["paper_section"] = extra_body.get("paper_section")
    post["body_inline"]["photo_image_url"] = extra_body.get("photo_image_url")
    post["display_order"] = extra.get("display_order")
    post["editor_id"] = extra.get("editor_id")


LENS_CARD_COLUMNS = """
    slug AS id, title AS headline, subtitle AS context, published_at,
    cover_image_url,
    admin_extra #>> '{body_inline,category}' AS category,
    admin_extra #>> '{body_inline,subcategory}' AS subcategory,
    admin_extra #>> '{body_inline,paper_section}' AS paper_section,
    admin_extra #>> '{body_inline,photo_image_url}' AS photo_image_url
"""


def lens_cards(rows) -> List[Dict[str, Any]]:
    return [
        {
            **dict(row),
            "headline": row["headline"] or "",
            "context": row["context"] or "",
            "date": row["published_at"].astimezone(_KST).date().isoformat() if row["published_at"] else "",
            "published_at": row["published_at"].isoformat() if row["published_at"] else None,
        }
        for row in rows
    ]


def list_lens_cards() -> List[Dict[str, Any]]:
    """기사 링크와 지면 달력에만 쓰는 최신순 목록."""
    with get_cursor() as cur:
        cur.execute(f"""
            SELECT {LENS_CARD_COLUMNS}
            FROM publications
            WHERE status = 'published' AND deleted_at IS NULL
            ORDER BY published_at DESC
            LIMIT 1000
        """)
        return lens_cards(cur.fetchall())


def list_published_posts(channel: str, date: Optional[str], limit: int = 20) -> List[Dict[str, Any]]:
    with get_cursor() as cur:
        if channel == "lens":
            sql = """
                SELECT id AS publication_id, slug, title, subtitle, cover_image_url,
                       source_url, status, published_at, created_at, updated_at,
                       admin_extra,
                       NULL AS video_url, NULL AS transcript,
                       NULL AS images_json, NULL AS body_json
                FROM publications
                WHERE status = %s AND deleted_at IS NULL
            """
            params: List[Any] = ["published"]
            if date:
                # KST 하루를 [자정, 다음 자정) 범위로 비교한다. 컬럼에 함수를 씌우면(…::date = %s) publications_published_idx를
                # 범위 탐색으로 쓸 수 없어 부분 인덱스를 훑게 되므로, 상수 쪽에서 경계를 계산해 인덱스를 탄다(결과는 같다).
                sql += (
                    " AND published_at >= (%s::date)::timestamp AT TIME ZONE 'Asia/Seoul'"
                    " AND published_at < ((%s::date) + 1)::timestamp AT TIME ZONE 'Asia/Seoul'"
                )
                params.extend([date, date])
            sql += " ORDER BY published_at DESC LIMIT %s"
            params.append(limit)
            cur.execute(sql, params)
        else:
            fmt = _CHANNEL_TO_FORMAT.get(channel)
            if not fmt:
                return []
            select = _LIST_SELECT if channel in _LIGHT_LIST_CHANNELS else _BASE_SELECT
            sql = select + " WHERE p.status = %s AND p.deleted_at IS NULL AND r.id IS NOT NULL"
            params = [fmt, "published"]
            if date:
                # 위 lens 분기와 같은 이유로 KST 하루 범위 비교(컬럼에 함수를 씌우지 않는다).
                sql += (
                    " AND p.published_at >= (%s::date)::timestamp AT TIME ZONE 'Asia/Seoul'"
                    " AND p.published_at < ((%s::date) + 1)::timestamp AT TIME ZONE 'Asia/Seoul'"
                )
                params.extend([date, date])
            sql += " ORDER BY p.published_at DESC LIMIT %s"
            params.append(limit)
            cur.execute(sql, params)

        rows = [dict(r) for r in cur.fetchall()]

        lens_labels_by_pub: Dict[int, List[str]] = {}
        if channel == "lens" and rows:
            pub_ids = [r["publication_id"] for r in rows]
            cur.execute(
                # 목록에는 URL을 싣지 않으므로 저장된 형식 이름만으로 빈 바로가기를 만들지 않는다.
                "SELECT publication_id, format FROM renditions r WHERE publication_id = ANY(%s) "
                "AND (format <> 'webtoon' OR EXISTS (SELECT 1 FROM webtoon_panels wp "
                "WHERE wp.rendition_id = r.id AND btrim(wp.image_url) <> '')) "
                "AND (format <> 'video' OR EXISTS (SELECT 1 FROM media_assets ma "
                "WHERE ma.rendition_id = r.id AND btrim(ma.file_url) <> '')) "
                "ORDER BY publication_id, "
                "CASE format WHEN 'letter' THEN 0 WHEN 'webtoon' THEN 1 "
                "WHEN 'podcast' THEN 2 WHEN 'video' THEN 3 ELSE 4 END",
                (pub_ids,),
            )
            for r in cur.fetchall():
                lens_labels_by_pub.setdefault(r["publication_id"], []).append(
                    _FORMAT_TO_LENS_LABEL.get(r["format"], r["format"] or "")
                )

        posts = []
        for row in rows:
            row["channel"] = channel
            row["images"] = row.pop("images_json", None) or []
            row["body_paragraphs"] = row.pop("body_json", None) or []
            post = _row_to_post(row)
            if channel == "lens":
                extra_by_label = _lens_extra_by_label(row.get("admin_extra"))
                post["body_inline"]["lenses"] = [
                    {
                        "label": label,
                        "question": extra_by_label.get(label, {}).get("question") or "",
                        "bullets": [b for b in (extra_by_label.get(label, {}).get("bullets") or []) if b],
                        "keywords": [
                            k for k in (extra_by_label.get(label, {}).get("keywords") or [])
                            if k.get("term") and k.get("explain")
                        ],
                    }
                    for label in lens_labels_by_pub.get(row["publication_id"], [])
                ]
            _apply_admin_extra(post, row.get("admin_extra"))
            posts.append(post)
        return posts


_BY_PUBLICATION_ID_SELECT = """
    SELECT p.id AS publication_id, p.slug, p.title, p.subtitle, p.cover_image_url,
           p.source_url, p.status, p.published_at, p.created_at, p.updated_at,
           p.admin_extra,
           r.format,
           ma.file_url AS video_url, ma.thumbnail_url AS media_thumbnail_url, ma.transcript,
           (SELECT jsonb_agg(jsonb_build_object('url', wp.image_url, 'caption', wp.dialogue) ORDER BY wp.position)
            FROM webtoon_panels wp WHERE wp.rendition_id = r.id) AS images_json,
           (SELECT jsonb_agg(rb.content ORDER BY rb.position)
            FROM rendition_blocks rb WHERE rb.rendition_id = r.id) AS body_json
    FROM publications p
    LEFT JOIN renditions r ON r.publication_id = p.id
    LEFT JOIN media_assets ma ON ma.rendition_id = r.id
    WHERE p.id = %s AND p.status = 'published' AND p.deleted_at IS NULL
"""
_ORDER_LIMIT_ONE = " ORDER BY r.id LIMIT 1"


_ARTICLE_NO_RE = re.compile(r"/article/([A-Za-z0-9]+)")


def _source_reporter(cur, source_url: Optional[str]) -> Optional[str]:
    """원문 기사를 쓴 기자. 수집해 둔 기사(articles)에 없으면 None — 이름을 지어내지 않는다."""
    match = _ARTICLE_NO_RE.search(source_url or "")
    if not match:
        return None
    cur.execute("SELECT reporter_name FROM articles WHERE article_no = %s", (match.group(1),))
    row = cur.fetchone()
    return ((row or {}).get("reporter_name") or "").strip() or None


def get_published_post_by_slug(slug: str, channel: Optional[str] = None) -> Optional[Dict[str, Any]]:
    with get_cursor() as cur:
        cur.execute("SELECT id FROM publications WHERE slug = %s", (slug,))
        row = cur.fetchone()
        pub_id = row["id"] if row else None

        if pub_id is None:
            cur.execute(
                "SELECT publication_id FROM publication_slug_history WHERE old_slug = %s",
                (slug,),
            )
            hist_row = cur.fetchone()
            if not hist_row:
                return None
            pub_id = hist_row["publication_id"]

        if channel == "lens":
            cur.execute(
                """
                SELECT id AS publication_id, slug, title, subtitle, cover_image_url,
                       source_url, status, published_at, created_at, updated_at,
                       admin_extra
                FROM publications
                WHERE id = %s AND status = 'published' AND deleted_at IS NULL
                """,
                (pub_id,),
            )
            pub_row = cur.fetchone()
            if not pub_row:
                return None
            pub_row = dict(pub_row)
            pub_row["channel"] = "lens"
            pub_row["images"] = []
            pub_row["body_paragraphs"] = []
            post = _row_to_post(pub_row)
            post["body_inline"]["lenses"] = _fetch_lens_items(cur, pub_id, pub_row.get("admin_extra"))
            _apply_admin_extra(post, pub_row.get("admin_extra"))
            post["reporter_name"] = _source_reporter(cur, pub_row.get("source_url"))
            return post

        fmt = _CHANNEL_TO_FORMAT.get(channel) if channel else None
        found = None
        if fmt:
            cur.execute(_BY_PUBLICATION_ID_SELECT + " AND r.format = %s" + _ORDER_LIMIT_ONE, (pub_id, fmt))
            found = cur.fetchone()
        if not found:
            cur.execute(_BY_PUBLICATION_ID_SELECT + _ORDER_LIMIT_ONE, (pub_id,))
            found = cur.fetchone()
        if not found:
            return None
        found = dict(found)
        found["channel"] = _FORMAT_TO_CHANNEL.get(found.get("format"), "lens")
        found["images"] = found.pop("images_json", None) or []
        found["body_paragraphs"] = found.pop("body_json", None) or []
        post = _row_to_post(found)
        _apply_admin_extra(post, found.get("admin_extra"))
        return post
