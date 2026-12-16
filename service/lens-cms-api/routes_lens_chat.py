"""AI LENS 대화 화면 API — 근거 기사와 함께 답하고(`/api/v2/lens-chat`), 모은 근거로 보고서 초안을 쓴다(`/api/v2/lens-report`).

공개 라우트(로그인 없음)이며 모델 호출 비용이 드므로 입력 길이와 근거 개수를 제한한다.
"""
import asyncio

from fastapi import APIRouter, Body, Request
from fastapi.responses import JSONResponse

import lens_chat
import lens_report
from rate_limit import SlidingWindowLimiter, client_ip

router = APIRouter()
_MAX_MESSAGE_CHARS = 300
# 분당 한도 — 이용자(IP)별과 서버 전체. 보고서는 호출이 무거워 더 좁게 둔다.
_CHAT_LIMIT = SlidingWindowLimiter(per_key=12, total=120)
_REPORT_LIMIT = SlidingWindowLimiter(per_key=4, total=30)
_TOO_MANY = JSONResponse(status_code=429, content={"error": "요청이 많아요. 잠시 뒤 다시 시도해 주세요."})


@router.post("/api/v2/lens-chat")
async def post_lens_chat(request: Request, payload: dict = Body(...)):
    if not _CHAT_LIMIT.allow(client_ip(request.headers.get("x-forwarded-for"), request.client.host if request.client else None)):
        return _TOO_MANY
    message = str(payload.get("message", "")).strip()
    if not message:
        return JSONResponse(status_code=400, content={"error": "메시지를 입력해주세요."})
    if len(message) > _MAX_MESSAGE_CHARS:
        return JSONResponse(status_code=400, content={"error": "질문은 300자 이내로 입력해주세요."})
    history = payload.get("history") if isinstance(payload.get("history"), list) else None
    return await asyncio.to_thread(lens_chat.generate_lens_reply, message, history)


@router.post("/api/v2/lens-report")
async def post_lens_report(request: Request, payload: dict = Body(...)):
    if not _REPORT_LIMIT.allow(client_ip(request.headers.get("x-forwarded-for"), request.client.host if request.client else None)):
        return _TOO_MANY
    topic = payload.get("topic") if isinstance(payload.get("topic"), str) else None
    doc = await asyncio.to_thread(lens_report.generate_report, payload.get("evidence"), topic)
    if doc is None:
        return JSONResponse(status_code=422, content={"error": "근거 기사가 없거나 초안을 만들지 못했어요."})
    return doc
