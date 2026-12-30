"""AI LENS 대화 화면 API — 근거 기사와 함께 답하고(`/api/v2/lens-chat`), 모은 근거로 보고서 초안을 쓴다(`/api/v2/lens-report`).

로그인한 사용자가 쓴다(Cognito ID 토큰 검증). 모델 호출 비용이 드는 경로라 누구인지 서버에서 확인하고,
이용자(sub)별로 요청을 제한하며 입력 길이와 근거 개수도 제한한다.
예외: 검색·기사 옆 AI LENS 창은 기기 값(guest_id)을 함께 보내며, 로그인 없이 3번까지 답한다(guest_quota).
"""
import asyncio

from fastapi import APIRouter, Body, Request
from fastapi.responses import JSONResponse

import guest_quota
import lens_agent
import lens_chat
import lens_report
from cognito_auth import AuthError, verify_bearer
from rate_limit import SlidingWindowLimiter, client_ip

router = APIRouter()
_MAX_MESSAGE_CHARS = 300
# 분당 한도 — 이용자(로그인 계정)별과 서버 전체. 보고서는 호출이 무거워 더 좁게 둔다.
_CHAT_LIMIT = SlidingWindowLimiter(per_key=12, total=120)
_REPORT_LIMIT = SlidingWindowLimiter(per_key=4, total=30)
_AGENT_LIMIT = SlidingWindowLimiter(per_key=4, total=40)  # 에이전트 경로(모델 호출 2~4회)는 분당 사용자별 4회, 서버 전체 40회
_TOO_MANY = JSONResponse(status_code=429, content={"error": "요청이 많아요. 잠시 뒤 다시 시도해 주세요."})
_LOGIN_REQUIRED = JSONResponse(status_code=401, content={"error": "로그인이 필요해요."})
_GUEST_USED_UP = JSONResponse(status_code=401, content={"error": "무료 질문을 모두 썼어요. 로그인하면 계속 물어볼 수 있어요.", "guest_remaining": 0})


def _user_id(authorization: str | None) -> str | None:
    """Authorization 헤더가 유효한 Cognito ID 토큰이면 사용자 id(sub), 아니면 None. 키 조회가 네트워크를 쓰므로 스레드에서 부른다."""
    try:
        return verify_bearer(authorization)["sub"]
    except AuthError:
        return None


@router.post("/api/v2/lens-chat")
async def post_lens_chat(request: Request, payload: dict = Body(...)):
    authorization = request.headers.get("authorization")
    uid = await asyncio.to_thread(_user_id, authorization)
    # 토큰을 보냈는데 만료·위조면 손님으로 바꿔 주지 않고 다시 로그인하게 한다.
    guest = guest_quota.valid_guest_id(payload.get("guest_id")) if not authorization and "editor_question" not in payload else None
    if uid is None and guest is None:
        return _LOGIN_REQUIRED
    if not _CHAT_LIMIT.allow(uid or f"guest:{guest}"):
        return _TOO_MANY
    message = str(payload.get("message", "")).strip()
    if not message:
        return JSONResponse(status_code=400, content={"error": "메시지를 입력해주세요."})
    if len(message) > _MAX_MESSAGE_CHARS:
        return JSONResponse(status_code=400, content={"error": "질문은 300자 이내로 입력해주세요."})
    options = {}
    if "editor_question" in payload:
        question = payload["editor_question"]
        question = question.strip() if isinstance(question, str) else ""
        if not question or (message != question and not message.startswith(question + " (")):
            return JSONResponse(status_code=400, content={"error": "질문을 확인해 주세요."})
        options["editor_question"] = question
    # 에이전트 경로는 롤아웃 대상(LENS_CHAT_AGENT_PERCENT)에게만 열고, 호출이 무거워 사용자별 한도를 따로 둔다. 한도를 넘으면 빠른 경로로 답한다(거절하지 않는다).
    gate = (lambda: _AGENT_LIMIT.allow(uid)) if uid and not options and lens_agent.in_rollout(uid) else None
    ip = client_ip(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"))
    taken = None
    if guest:  # 입력 확인을 모두 통과한 질문만 센다
        taken = await asyncio.to_thread(guest_quota.take, guest, ip)
        if taken is None:
            return _LOGIN_REQUIRED
        if taken[0] < 0:
            return _GUEST_USED_UP
    try:
        reply = await _reply(message, payload, gate, options)
    except Exception:
        if taken:
            await asyncio.to_thread(guest_quota.give_back, guest, ip, taken[1])
        raise
    return {**reply, "guest_remaining": taken[0]} if taken else reply


async def _reply(message: str, payload: dict, gate, options: dict) -> dict:
    # 캐릭터 챗 대화방은 사안(지면 글)을 함께 보낸다 — 그 원문을 근거 1순위로 고정한다.
    pinned = await asyncio.to_thread(lens_chat.story_evidence, payload.get("story_id"), payload.get("story_title")) if (payload.get("story_id") or payload.get("story_title")) else None
    return await asyncio.to_thread(lens_chat.generate_lens_reply, message, payload.get("history"), payload.get("prev_evidence"), "default", gate, pinned, **options)


@router.post("/api/v2/lens-report")
async def post_lens_report(request: Request, payload: dict = Body(...)):
    uid = await asyncio.to_thread(_user_id, request.headers.get("authorization"))
    if uid is None:
        return _LOGIN_REQUIRED
    if not _REPORT_LIMIT.allow(uid):
        return _TOO_MANY
    topic = payload.get("topic") if isinstance(payload.get("topic"), str) else None
    doc = await asyncio.to_thread(lens_report.generate_report, payload.get("evidence"), topic)
    if doc is None:
        return JSONResponse(status_code=422, content={"error": "근거 기사가 없거나 초안을 만들지 못했어요."})
    return doc
