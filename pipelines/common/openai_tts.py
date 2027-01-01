"""OpenAI 음성 합성(gpt-4o-mini-tts) — 기존 영상 음성 공급자 "openai"(2026-12-12).

팟캐스트는 이 모듈을 사용하지 않는다.
비용 중지 기간에는 키를 조회하지 않으며 Polly 대체 합성도 하지 않는다.

목소리·말투: 남성 onyx(허브 시험 2026-12-12). 지시문은 2026-12-21 블라인드 비교(10종)에서 고른 뉴스 앵커 톤으로 바꿈(이전: 해설자 톤).
키: OpenAI 지원 크레딧 프로젝트 AI_LENS 키(기본 `ai-labs/openai-webtoon-image`, 2026-12-12 프로젝트 모델 전체 허용).
`OPENAI_TTS_SECRET_ID`로 바꿀 수 있다.
단가(developers.openai.com/api/docs/pricing): 텍스트 입력 $0.60 / 100만 토큰, 오디오 출력 $12 / 100만 토큰.
"""
import json
import os
import re

import boto3
import requests

MODEL = os.environ.get("OPENAI_TTS_MODEL", "gpt-4o-mini-tts")
VOICE = os.environ.get("OPENAI_TTS_VOICE", "onyx")
INSTRUCTIONS = os.environ.get(
    "OPENAI_TTS_INSTRUCTIONS",
    "뉴스 앵커처럼 차분하고 또렷하게. 약간 빠른 속도로, 문장 끝을 무겁게 내리지 말고 자연스럽게 이어 읽기.",
)
SECRET_ID = os.environ.get("OPENAI_TTS_SECRET_ID", "ai-labs/openai-webtoon-image")
_URL = "https://api.openai.com/v1/audio/speech"
# 입력 한도는 2000토큰. 한국어 1200자면 넉넉히 그 안이다. 문장 경계에서 나눈다.
_MAX_CHARS = 1200

_key: str | None = None


def get_api_key() -> str:
    from cost_hold import require_generation_enabled
    require_generation_enabled()
    global _key
    if _key is None:
        sm = boto3.client("secretsmanager", region_name=os.environ.get("AWS_REGION", "us-east-1"))
        _key = json.loads(sm.get_secret_value(SecretId=SECRET_ID)["SecretString"])["OPENAI_API_KEY"]
    return _key


def split_text(text: str, limit: int = _MAX_CHARS) -> list[str]:
    if len(text) <= limit:
        return [text]
    chunks: list[str] = []
    current = ""
    for sentence in re.split(r"(?<=[.!?다요]\s)", text):
        if current and len(current) + len(sentence) > limit:
            chunks.append(current)
            current = sentence
        else:
            current += sentence
    if current:
        chunks.append(current)
    return chunks


def synthesize(text: str) -> bytes:
    """text → mp3 bytes. 중지 중에는 키 조회 전 종료하며 다른 공급자로 전환하지 않는다."""
    from cost_hold import require_generation_enabled
    require_generation_enabled()
    headers = {"Authorization": f"Bearer {get_api_key()}", "Content-Type": "application/json"}
    audio = b""
    for chunk in split_text(text):
        resp = requests.post(
            _URL, headers=headers, timeout=120,
            json={"model": MODEL, "voice": VOICE, "input": chunk, "instructions": INSTRUCTIONS, "response_format": "mp3"},
        )
        if resp.status_code != 200:
            raise RuntimeError(f"OpenAI TTS 오류({resp.status_code}): {resp.text[:300]}")
        audio += resp.content
    print(f"    [openai tts usage] model={MODEL} voice={VOICE} chars={len(text)} chunks={len(split_text(text))}")
    return audio
