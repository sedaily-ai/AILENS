"""팟캐스트 전용 Gemini TTS. 기존 영상 인증정보·음성 설정과 분리한다."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess

import boto3

import google_tts
from generation_budget import reserve_voice
from cost_hold import GenerationPaused

DIRECTION = (
    "한국어 경제 뉴스 앵커처럼 차분하고 또렷하게, 대화하듯 자연스럽게 읽어 주세요. "
    "금액과 비율은 단위까지 정확히 읽고 문장 사이에 짧게 쉬세요. "
)


def parse_prompt_doc(content: str) -> dict:
    """이전 공급자 설정이나 모호한 값이 넘어오면 발행을 보류한다."""
    fields = {}
    for chunk in re.split(r"(?m)^##[ \t]+", content)[1:]:
        name, _, value = chunk.partition("\n")
        name = name.strip()
        if name in fields:
            raise ValueError("팟캐스트 음성 설정 중복")
        fields[name] = value.strip()
    return {"provider": fields.get("PROVIDER", ""), "google_voice": fields.get("GOOGLE_VOICE", "")}


def get_voice_settings() -> dict:
    import ddb_prompt

    return parse_prompt_doc(ddb_prompt.load_prompt("podcast-voice", "published"))


def _checked_voice(voice: str) -> str:
    if voice not in google_tts.VOICE_IDS:
        raise ValueError("팟캐스트 Google 성우 설정 확인 필요")
    return voice


def _check_enabled() -> None:
    # 발행 배치와 별도로 관리자 미리듣기와 단독 스크립트에도 적용한다.
    if os.environ.get("PODCAST_GOOGLE_TTS_ENABLED") != "1":
        raise GenerationPaused("팟캐스트 Google 음성 합성이 중지되어 있습니다.")


def published_voice() -> str:
    _check_enabled()
    settings = get_voice_settings()
    if settings.get("provider") != "google":
        raise GenerationPaused("팟캐스트 Google 음성 설정 발행이 필요합니다.")
    return _checked_voice(settings.get("google_voice", ""))


def _secret_id() -> str:
    # 컨테이너와 Lambda zip에는 정본에서 추출한 이름만 들어간다.
    path = Path(__file__).with_name("podcast_secret.env")
    if not path.exists():
        path = Path(__file__).resolve().parents[2] / "config/resources.env"
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("PODCAST_GOOGLE_SECRET_ID="):
            name = line.partition("=")[2].strip().strip('"')
            if name:
                return name
    raise ValueError("팟캐스트 전용 시크릿 이름 누락")


def _podcast_key() -> str:
    # 키를 영상 모듈의 전역 캐시와 공유하지 않는다. 실패해도 다른 시크릿을 조회하지 않는다.
    try:
        client = boto3.client("secretsmanager", region_name="us-east-1")
        payload = client.get_secret_value(SecretId=_secret_id())["SecretString"]
        key = json.loads(payload)["api_key"]
        if not isinstance(key, str) or not key.strip() or any(c.isspace() for c in key.strip()):
            raise ValueError
        return key.strip()
    except Exception:
        raise RuntimeError("팟캐스트 전용 Google 키 또는 읽기 권한을 확인하세요.") from None


def _wav(text: str, voice: str, *, preview: bool) -> bytes:
    """관리자와 발행 작업은 같은 대본 지시문과 전용 인증정보를 사용한다."""
    _check_enabled()
    _checked_voice(voice)
    if not text.strip():
        raise ValueError("팟캐스트 대본이 비어 있습니다.")
    key = _podcast_key()
    settle = reserve_voice(optional=preview)
    return google_tts.request_wav(text.strip(), voice, api_key=key, style=DIRECTION, settle=settle)


def preview_wav(text: str, voice: str) -> bytes:
    return _wav(text, voice, preview=True)


def synthesize(text: str, *, google_voice: str | None = None) -> bytes:
    """ffmpeg가 있는 발행 컨테이너에서만 WAV를 MP3로 변환한다."""
    voice = published_voice() if google_voice is None else _checked_voice(google_voice)
    _check_enabled()
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("팟캐스트 MP3 변환에 ffmpeg가 필요합니다.")
    wav = _wav(text, voice, preview=False)
    result = subprocess.run(
        [ffmpeg, "-v", "error", "-f", "wav", "-i", "pipe:0", "-map", "0:a:0",
         "-c:a", "libmp3lame", "-b:a", "96k", "-f", "mp3", "pipe:1"],
        input=wav, capture_output=True, check=True, timeout=60,
    )
    if not result.stdout:
        raise RuntimeError("팟캐스트 MP3 변환 실패")
    return result.stdout
