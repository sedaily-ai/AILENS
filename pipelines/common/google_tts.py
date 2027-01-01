"""Google Gemini 텍스트 음성 변환 모듈(2026-10-22).

CMS 영상 탭의 제공자 "Google"이 쓴다. 영상 렌더의 실제 TTS는 Node(pipelines/video/src/lib/tts.ts)가
하며, video_settings.get_render_env()가 이 모듈의 get_api_key()로 읽은 키를 GOOGLE_TTS_API_KEY 환경변수로
넘긴다(elevenlabs_tts.py와 같은 구조). 영상 미리듣기는 synthesize(), 팟캐스트는 전용 키로 request_wav()를 쓴다.

API 키는 Secrets Manager `ai-labs/google-tts`({"api_key": "..."})이며, 회사 구글 계정의 AI Studio에서
만든 키다. 성우는 언어별로 나뉘지 않는다 — 같은 성우가 대본 언어(영어·한국어)대로 읽는다.

응답은 WAV(24kHz·모노·16bit)다(2026-10-21 실제 호출과 ai.google.dev 문서로 확인). 렌더 경로(tts.ts)는
ffmpeg로 mp3로 바꾸고, 미리듣기는 브라우저가 WAV를 그대로 재생하므로 바꾸지 않는다.
"""
import base64
import io
import json
import os
import urllib.error
import urllib.request
import wave

import boto3

_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
_SECRET_ID = os.environ.get("GOOGLE_TTS_SECRET_ID", "ai-labs/google-tts")
# 이름에 preview가 없는 모델(2026-10-21 이 키의 models 목록으로 확인). tts.ts의 GOOGLE_TTS_MODEL과 같은 값.
MODEL_ID = "gemini-3.8-flash-tts"
_TIMEOUT_SECONDS = 300  # elevenlabs_tts.py와 같은 이유(전체 각본 미리듣기)

# ai.google.dev/gemini-api/docs/speech-generation "Voice options" 표 30종(2026-10-22 확인).
# 라벨의 설명은 그 표의 스타일 설명을 옮긴 것. admin/frontend PromptChatLab/googleVoices.ts와 같은 목록.
VOICES: list[dict] = [
    {"id": "Kore", "label": "Kore — 단호한"},
    {"id": "Puck", "label": "Puck — 경쾌한"},
    {"id": "Charon", "label": "Charon — 정보 전달형"},
    {"id": "Zephyr", "label": "Zephyr — 밝은"},
    {"id": "Fenrir", "label": "Fenrir — 들뜬"},
    {"id": "Leda", "label": "Leda — 젊은"},
    {"id": "Orus", "label": "Orus — 단호한"},
    {"id": "Aoede", "label": "Aoede — 산뜻한"},
    {"id": "Callirrhoe", "label": "Callirrhoe — 느긋한"},
    {"id": "Autonoe", "label": "Autonoe — 밝은"},
    {"id": "Enceladus", "label": "Enceladus — 숨소리 섞인"},
    {"id": "Iapetus", "label": "Iapetus — 또렷한"},
    {"id": "Umbriel", "label": "Umbriel — 느긋한"},
    {"id": "Algieba", "label": "Algieba — 부드러운"},
    {"id": "Despina", "label": "Despina — 부드러운"},
    {"id": "Erinome", "label": "Erinome — 또렷한"},
    {"id": "Algenib", "label": "Algenib — 거친"},
    {"id": "Rasalgethi", "label": "Rasalgethi — 정보 전달형"},
    {"id": "Laomedeia", "label": "Laomedeia — 경쾌한"},
    {"id": "Achernar", "label": "Achernar — 부드러운"},
    {"id": "Alnilam", "label": "Alnilam — 단호한"},
    {"id": "Schedar", "label": "Schedar — 차분한"},
    {"id": "Gacrux", "label": "Gacrux — 성숙한"},
    {"id": "Pulcherrima", "label": "Pulcherrima — 적극적인"},
    {"id": "Achird", "label": "Achird — 친근한"},
    {"id": "Zubenelgenubi", "label": "Zubenelgenubi — 편안한"},
    {"id": "Vindemiatrix", "label": "Vindemiatrix — 온화한"},
    {"id": "Sadachbia", "label": "Sadachbia — 생기 있는"},
    {"id": "Sadaltager", "label": "Sadaltager — 박식한"},
    {"id": "Sulafat", "label": "Sulafat — 따뜻한"},
]
VOICE_IDS = {v["id"] for v in VOICES}
DEFAULT_VOICE = "Kore"

_api_key_cache: str | None = None


def get_api_key() -> str:
    global _api_key_cache
    if _api_key_cache:
        return _api_key_cache
    client = boto3.client("secretsmanager", region_name="us-east-1")
    secret = json.loads(client.get_secret_value(SecretId=_SECRET_ID)["SecretString"])
    _api_key_cache = secret["api_key"].strip()
    return _api_key_cache


def _pcm_to_wav(pcm: bytes, rate: int = 24000) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return buf.getvalue()


def synthesize(text: str, voice: str | None = None) -> bytes:
    """text → WAV bytes. 목록에 없는 성우면 DEFAULT_VOICE로 합성한다."""
    voice = voice if voice in VOICE_IDS else DEFAULT_VOICE
    return request_wav(text, voice, api_key=get_api_key())


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise RuntimeError("Google 음성 요청 리디렉션 차단")


def request_wav(text: str, voice: str, *, api_key: str, style: str | None = None, settle=None) -> bytes:
    """호출부가 지정한 키로 딱 한 번 요청한다. 다른 키·성우·모델을 선택하지 않는다."""
    if voice not in VOICE_IDS or not text.strip() or not api_key.strip():
        raise ValueError("Google 음성 요청 설정 확인 필요")
    # Gemini 3.8은 text를 그대로 낭독한다. 연출 지시는 대본과 분리한다.
    part = {"text": text}
    if style:
        part["speechMetadata"] = {"style": style}
    body = {
        "contents": [{"parts": [part]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}},
        },
    }
    req = urllib.request.Request(
        f"{_API_BASE}/models/{MODEL_ID}:generateContent",
        data=json.dumps(body).encode("utf-8"),
        headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.build_opener(_NoRedirect()).open(req, timeout=_TIMEOUT_SECONDS) as res:
            data = json.loads(res.read())
    except urllib.error.HTTPError as e:
        # 오류 본문에 요청 내용이 포함될 수 있다.
        raise RuntimeError(f"Google TTS 오류({e.code}, voice: {voice})") from None
    if settle is not None:
        settle(data.get("usageMetadata"))
    try:
        candidate = data["candidates"][0]
        if candidate.get("finishReason") != "STOP":
            raise ValueError("불완전한 음성 응답")
        parts = candidate["content"]["parts"]
        if len(parts) != 1:
            raise ValueError("단일 음성 응답 필요")
        inline = parts[0]["inlineData"]
        audio = base64.b64decode(inline["data"], validate=True)
        mime = inline["mimeType"].lower().replace(" ", "")
        if mime.split(";")[0] == "audio/l16":
            if any(v.startswith("rate=") and v != "rate=24000" for v in mime.split(";")):
                raise ValueError("지원하지 않는 재생 속도")
            if not audio or len(audio) % 2:
                raise ValueError("PCM 길이 오류")
            return _pcm_to_wav(audio)
        if mime.split(";")[0] not in {"audio/wav", "audio/x-wav"}:
            raise ValueError("지원하지 않는 음성 형식")
        with wave.open(io.BytesIO(audio), "rb") as f:
            n = f.getnframes()
            if not n or f.getparams()[:3] != (1, 2, 24000) or len(f.readframes(n)) != 2*n:
                raise ValueError("WAV 형식 오류")
        return audio
    except (AttributeError, KeyError, IndexError, TypeError, ValueError, EOFError, wave.Error):
        raise RuntimeError("Google TTS에서 정상적인 음성을 받지 못했습니다.") from None
