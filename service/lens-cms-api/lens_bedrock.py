"""AI LENS 대화·보고서가 쓰는 Bedrock 호출 — 비용태깅 규칙에 따라 application inference profile ARN 으로만 호출한다.

베어 모델 ID(us.anthropic.*)를 넣지 않는다(태그가 붙을 자리가 없어 미지정 비용으로 샌다 — docs/architecture/비용태깅_규칙.md).
프로필 ARN 정본은 pipelines/common/bedrock_models.py(`lens_chat_haiku55`, `lens_report_haiku55`)이며, 이 서버는 해당 폴더를
배포 묶음에 싣지 않으므로 환경변수로 덮어쓸 수 있게 하고 기본값만 같은 값으로 둔다.
"""
import json
import logging
import os

logger = logging.getLogger(__name__)

_ACCOUNT = "887078546492"
CHAT_MODEL_ID = os.environ.get("LENS_CHAT_MODEL_ID", f"arn:aws:bedrock:us-east-1:{_ACCOUNT}:application-inference-profile/5mw8b0tgwzyi")
REPORT_MODEL_ID = os.environ.get("LENS_REPORT_MODEL_ID", f"arn:aws:bedrock:us-east-1:{_ACCOUNT}:application-inference-profile/6r7eyzhgnkg1")

_client = None


def _get_client():
    global _client
    if _client is None:
        import boto3  # 늦게 불러온다 — 단위 테스트에서는 필요 없다
        _client = boto3.client("bedrock-runtime", region_name="us-east-1")
    return _client


def invoke(model_id: str, system: str, messages: list, max_tokens: int, kind: str = "chat", cache_system: bool = False) -> str:
    """모델을 한 번 부른다.

    - 이 모델은 기본으로 숨은 추론(thinking)을 하고 그 토큰이 max_tokens 에서 빠진다 — 추론이 한도를 다 쓰면 본문이 빈 채로 끝나
      답이 '근거 부족'으로 바뀌고 지연도 길어지므로 끈다.
    - cache_system=True 면 시스템 프롬프트를 프롬프트 캐시에 올린다(입력 비용: 읽기 10%, 쓰기 125%, 기본 5분 유지, 적중할 때마다 연장).
      캐시는 앞부분(시스템)이 글자 하나까지 같아야 적중하므로, 요청마다 바뀌는 내용(근거 기사, 질문, 날짜)은 시스템에 넣지 않는다.
    - 호출마다 토큰 사용량을 한 줄로 남긴다 — 비용 절감 효과(캐시 적중)를 실제 숫자로 확인하기 위함.
    """
    system_field = [{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}] if cache_system else system
    resp = _get_client().invoke_model(
        modelId=model_id,
        contentType="application/json",
        accept="application/json",
        body=json.dumps({
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": max_tokens,
            "system": system_field,
            "messages": messages,
            "thinking": {"type": "disabled"},
        }),
    )
    body = json.loads(resp["body"].read())
    text = "".join(b.get("text", "") for b in body.get("content", []) if b.get("type") == "text")
    _log_usage(kind, body)
    if body.get("stop_reason") == "max_tokens":
        logger.warning("[lens-bedrock] max_tokens 도달 — 출력이 잘렸을 수 있음 (len=%d)", len(text))
    return text


def _log_usage(kind: str, body: dict) -> None:
    usage = body.get("usage") or {}
    logger.warning(
        "[lens-usage] kind=%s in=%s cache_write=%s cache_read=%s out=%s",
        kind, usage.get("input_tokens"), usage.get("cache_creation_input_tokens", 0), usage.get("cache_read_input_tokens", 0), usage.get("output_tokens"),
    )


def invoke_tools(model_id: str, system: str, messages: list, tools: list, max_tokens: int = 400, kind: str = "agent-collect") -> dict:
    """도구 호출(tool use) 한 번 — 응답 본문(content 블록, stop_reason)을 그대로 돌려준다. 에이전트 수집 루프가 쓴다.
    같은 프로필·같은 본문 형식에 tools 만 더한다(2026-12-17 스파이크로 지원 확인: docs/architecture/lens-챗봇-에이전트-경로-v1-설계.md 13장)."""
    resp = _get_client().invoke_model(
        modelId=model_id,
        contentType="application/json",
        accept="application/json",
        body=json.dumps({
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": max_tokens,
            "system": system,
            "messages": messages,
            "tools": tools,
            "tool_choice": {"type": "auto"},
            "thinking": {"type": "disabled"},
        }),
    )
    body = json.loads(resp["body"].read())
    _log_usage(kind, body)
    return body
