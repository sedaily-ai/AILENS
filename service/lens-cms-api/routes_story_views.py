"""타임머신 이야기 읽은 수 기록과 오늘의 인기 이야기(공개).

nginx와 CDN이 이미 이 서버로 보내는 /api/v2/posts 아래에 둔다. 단건 slug 주소와 겹치지 않게 두 칸 이상으로 쓴다.
"""
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, Response

import story_views
from rate_limit import SlidingWindowLimiter, client_ip

router = APIRouter()
_LIMIT = SlidingWindowLimiter(per_key=60, total=1200)


@router.get("/api/v2/posts/stories/pick")
def get_story_pick():
    return JSONResponse({"story": story_views.pick()}, headers={"Cache-Control": "no-store"})


@router.post("/api/v2/posts/stories/{story_id}/view")
def post_story_view(story_id: str, request: Request):
    if story_id not in story_views.STORY_IDS:
        raise HTTPException(status_code=404, detail="story not found")
    ip = client_ip(request.headers.get("x-forwarded-for"), request.client.host if request.client else None)
    if not _LIMIT.allow(ip):
        raise HTTPException(status_code=429, detail="too many requests")
    story_views.record(story_id, ip, request.headers.get("user-agent", ""))
    return Response(status_code=204)
