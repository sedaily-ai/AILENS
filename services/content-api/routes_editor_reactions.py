"""캐릭터 챗 에디터 반응 API — 집계 조회(공개), 좋아요·대화 표시(로그인).

집계는 읽기만 하므로 로그인 없이 열고, 쓰기는 Cognito ID 토큰으로 사용자를 확인해 이용자별로 한도를 둔다.
"""
import asyncio

from fastapi import APIRouter, Body, Request
from fastapi.responses import JSONResponse

import editor_reactions_repo as repo
from cognito_auth import AuthError, verify_bearer
from letter_errors import LetterError
from rate_limit import SlidingWindowLimiter

router = APIRouter()
_WRITE_LIMIT = SlidingWindowLimiter(per_key=30, total=600)


def _user_id(authorization):
    try:
        return verify_bearer(authorization)["sub"]
    except AuthError:
        return None


def _err(e: LetterError) -> JSONResponse:
    return JSONResponse(status_code=getattr(e, "status", 400), content={"error": str(e)})


@router.get("/api/v2/editor-reactions")
async def get_editor_reactions(request: Request):
    """에디터별 좋아요·대화 수. 로그인했으면 내가 좋아요한 에디터도 함께 준다."""
    data = {"counts": await asyncio.to_thread(repo.counts), "mine": {}}
    uid = await asyncio.to_thread(_user_id, request.headers.get("authorization")) if request.headers.get("authorization") else None
    if uid:
        data["mine"] = await asyncio.to_thread(repo.mine, uid)
    return data


@router.post("/api/v2/editor-reactions/{editor_id}/like")
async def post_like(editor_id: str, request: Request, payload: dict = Body(...)):
    uid = await asyncio.to_thread(_user_id, request.headers.get("authorization"))
    if uid is None:
        return JSONResponse(status_code=401, content={"error": "로그인이 필요해요."})
    if not _WRITE_LIMIT.allow(uid):
        return JSONResponse(status_code=429, content={"error": "요청이 많아요. 잠시 뒤 다시 시도해 주세요."})
    try:
        liked = await asyncio.to_thread(repo.set_like, editor_id, uid, bool(payload.get("liked")))
    except LetterError as e:
        return _err(e)
    return {"liked": liked}


@router.post("/api/v2/editor-reactions/{editor_id}/chat")
async def post_chat(editor_id: str, request: Request):
    uid = await asyncio.to_thread(_user_id, request.headers.get("authorization"))
    if uid is None:
        return JSONResponse(status_code=401, content={"error": "로그인이 필요해요."})
    if not _WRITE_LIMIT.allow(uid):
        return JSONResponse(status_code=429, content={"error": "요청이 많아요. 잠시 뒤 다시 시도해 주세요."})
    try:
        await asyncio.to_thread(repo.mark_chat, editor_id, uid)
    except LetterError as e:
        return _err(e)
    return {"ok": True}
