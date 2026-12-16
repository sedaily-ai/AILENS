"""AI LENS 대화 화면 API — 근거 기사와 함께 답하고(`/api/v2/lens-chat`), 모은 근거로 보고서 초안을 쓴다(`/api/v2/lens-report`).

공개 라우트(로그인 없음)이며 모델 호출 비용이 드므로 입력 길이와 근거 개수를 제한한다.
"""
import asyncio

from fastapi import APIRouter, Body
from fastapi.responses import JSONResponse

import lens_chat
import lens_report

router = APIRouter()
_MAX_MESSAGE_CHARS = 300


@router.post("/api/v2/lens-chat")
async def post_lens_chat(payload: dict = Body(...)):
    message = str(payload.get("message", "")).strip()
    if not message:
        return JSONResponse(status_code=400, content={"error": "메시지를 입력해주세요."})
    if len(message) > _MAX_MESSAGE_CHARS:
        return JSONResponse(status_code=400, content={"error": "질문은 300자 이내로 입력해주세요."})
    history = payload.get("history") if isinstance(payload.get("history"), list) else None
    return await asyncio.to_thread(lens_chat.generate_lens_reply, message, history)


@router.post("/api/v2/lens-report")
async def post_lens_report(payload: dict = Body(...)):
    topic = payload.get("topic") if isinstance(payload.get("topic"), str) else None
    doc = await asyncio.to_thread(lens_report.generate_report, payload.get("evidence"), topic)
    if doc is None:
        return JSONResponse(status_code=422, content={"error": "근거 기사가 없거나 초안을 만들지 못했어요."})
    return doc
