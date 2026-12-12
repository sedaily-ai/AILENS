"""OpenAI 텍스트 호출 — `bedrock_client.call_text`의 포맷별 대체 경로(2026-12-12).

목적: OpenAI 지원 크레딧(프로젝트 `AI_LENS`, 2026-12-31 만료) 기간에 Bedrock 현금 지출을 줄인다.
기본은 꺼져 있다. 작업 정의 환경변수 `TEXT_OPENAI_MODELS`에 Bedrock 별칭별 OpenAI 모델을 적은
포맷만 OpenAI로 간다. OpenAI 호출이 실패하거나 빈 답이면 `call_text`가 같은 요청을 Bedrock으로
다시 보낸다(발행은 막지 않는다).

    TEXT_OPENAI_MODELS="podcast_sonnet5=<openai 모델>,letters_sonnet5=<openai 모델>"
    TEXT_OPENAI_MODELS="*=<openai 모델>"        # 모든 포맷

되돌리기: `TEXT_OPENAI_MODELS`를 지우거나 비운다(코드 배포 불필요).

키는 텍스트 전용 `ai-labs/openai-lens-text`를 쓴다(이미지 키와 분리). 옛 키
`sedaily-mbti/openai-api-key`는 "사업적 사용 불가"라 쓰지 않는다.
"""
import json
import os

import boto3

# 텍스트 전용 키(2026-12-12 신설). 크레딧 이미지 키와 분리. TEXT_OPENAI_SECRET_ID로 바꿀 수 있다.
SECRET_ID = os.environ.get("TEXT_OPENAI_SECRET_ID", "ai-labs/openai-lens-text")

# USD / 1M 토큰. 모델을 확정하면 OpenAI 모델 문서 단가로 채운다. 표에 없으면 usd=? 로 남긴다.
PRICES: dict[str, dict[str, float]] = {}

_key: str | None = None
_client = None


def _get_client():
    global _key, _client
    if _client is None:
        from openai import OpenAI

        sm = boto3.client("secretsmanager", region_name=os.environ.get("AWS_REGION", "us-east-1"))
        _key = json.loads(sm.get_secret_value(SecretId=SECRET_ID)["SecretString"])["OPENAI_API_KEY"]
        _client = OpenAI(api_key=_key, timeout=300, max_retries=2)
    return _client


def model_map() -> dict[str, str]:
    """`TEXT_OPENAI_MODELS`를 {별칭: OpenAI 모델}로 읽는다. 형식이 틀린 항목은 무시한다."""
    raw = os.environ.get("TEXT_OPENAI_MODELS", "").strip()
    out: dict[str, str] = {}
    for item in raw.split(","):
        alias, sep, model = item.partition("=")
        if sep and alias.strip() and model.strip():
            out[alias.strip()] = model.strip()
    return out


def openai_model_for(alias: str | None) -> str | None:
    if not alias:
        return None
    m = model_map()
    return m.get(alias) or m.get("*")


def usage_line(model: str, usage) -> str:
    """비용 추적용 한 줄. scripts/ops/lens-daily-cost.py가 이미지와 같은 방식으로 `usd=`를 더할 수 있다."""
    u = usage.model_dump() if hasattr(usage, "model_dump") else (usage or {})
    inp = u.get("input_tokens", 0) or 0
    out = u.get("output_tokens", 0) or 0
    cached = (u.get("input_tokens_details") or {}).get("cached_tokens", 0) or 0
    reasoning = (u.get("output_tokens_details") or {}).get("reasoning_tokens", 0) or 0
    p = PRICES.get(model)
    if p:
        usd = ((inp - cached) * p["in"] + cached * p.get("cached_in", p["in"]) + out * p["out"]) / 1_000_000
        usd_s = f"{usd:.4f}"
    else:
        usd_s = "?"
    return (f"    [openai text usage] model={model} in={inp} cached={cached} out={out}"
            f" reasoning={reasoning} usd={usd_s}")


def call(system_prompt: str, user_message: str, model: str, max_tokens: int,
         cached_user_prefix: str | None = None) -> str:
    """Responses API로 텍스트 한 번. 고정 지침은 instructions에, 고정 접두부는 입력 맨 앞에 두어
    OpenAI 자동 프롬프트 캐시(앞부분 일치)가 맞게 한다. 빈 답이면 ValueError."""
    client = _get_client()
    user = (cached_user_prefix + "\n\n" + user_message) if cached_user_prefix else user_message
    kwargs = {"model": model, "instructions": system_prompt, "input": user, "max_output_tokens": max_tokens}
    effort = os.environ.get("TEXT_OPENAI_REASONING_EFFORT", "").strip()
    if effort:
        kwargs["reasoning"] = {"effort": effort}
    resp = client.responses.create(**kwargs)
    print(usage_line(model, resp.usage))
    text = (resp.output_text or "").strip()
    if not text:
        raise ValueError(f"OpenAI 응답이 비었습니다(status={getattr(resp, 'status', '?')})")
    return resp.output_text
