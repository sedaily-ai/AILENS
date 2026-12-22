"""공개 카테고리 목록. 날짜는 한국 시간 기준 양끝을 포함한다."""
import json
import threading
from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query, Response

import cms_category_repo

_TOPICS = {
    "markets": "시그널", "property": "부동산", "economy": "경제", "finance": "금융",
    "industry": "산업", "politics": "정치", "national": "사회",
    "international": "국제", "culture": "문화",
}
# 기간·쪽 조합 수에 따라 잠금 개수가 증가하지 않게 고정한다.
_locks = [threading.Lock() for _ in range(32)]


def category_router(cache_get, cache_put):
    router = APIRouter()

    @router.get("/api/v2/posts/cards/category")
    def category_cards(
        slug: str, page: int = Query(1, ge=1, le=9007199254740991),
        size: Literal["20", "50", "100"] = "20",
        sub: Optional[str] = Query(None, min_length=1, max_length=32),
        start: Optional[date] = None, end: Optional[date] = None,
    ):
        if slug not in _TOPICS:
            raise HTTPException(404, "unknown category")
        if (start is None) != (end is None) or (start and start > end):
            raise HTTPException(422, "invalid date range")
        if sub and ("\x00" in sub or not sub.strip()):
            raise HTTPException(422, "invalid subcategory")
        key = ("category", slug, page, size, sub, start, end)
        with _locks[hash(key) % len(_locks)]:
            body = cache_get(key)
            if body is None:
                result = cms_category_repo.category_page(_TOPICS[slug], sub, start, end, page, int(size))
                body = json.dumps(result, ensure_ascii=False, separators=(",", ":")).encode()
                if start is None and page == result["page"] and result["rail"]:
                    cache_put(key, body)
        return Response(content=body, media_type="application/json", headers={"Cache-Control": "no-store"})

    return router
