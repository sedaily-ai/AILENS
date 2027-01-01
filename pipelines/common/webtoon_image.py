"""웹툰 3단계(이미지 생성) 프롬프트 조립 + OpenAI GPT Image 호출.

`pipelines/webtoon/pipeline.py`(자동 발행)와 admin 콘솔의 "이미지 실험" 패널이 공용으로 쓴다.
services/admin-api는 Lambda 배포 시 이 파일을 zip에 복사한다(`services/admin-api/deploy-admin-api.sh`).

STYLE/FIXED_CHARACTERS/IMAGE_MODEL은 admin이 발행한 DDB 문서(`PROMPT#webtoon-image/published`)가
정본이다. get_style()/get_fixed_characters()는 캐시 없이 매번 조회하며, 문서가 없거나 조회가
실패하면 `_STYLE_FALLBACK`/`_FIXED_CHARACTERS_FALLBACK`으로 폴백해 웹툰 생성이 중단되지 않게 한다.
실제 동작을 바꾸려면 코드가 아니라 admin "이미지 실험" 패널에서 발행한다.
"""
from __future__ import annotations

import base64
import json
import time
from pathlib import Path
from webtoon_image_prompt import (  # noqa: F401  (일부는 다른 모듈이 webtoon_image 에서 가져다 쓴다)
    CHARACTER_REINFORCEMENT,
    SCENE_REINFORCEMENT,
    _VALID_IMAGE_MODELS,
    build_background_prompt,
    characters_block,
    get_active_image_model,
    get_bubble_detect,
    get_bubble_style,
    get_fixed_characters,
    get_image_settings,
    get_style,
)

# 다른 모듈이 webtoon_image 에서 가져다 쓰는 이름(프롬프트 쪽에서 옮긴 것). pyflakes 가 re-export 를 미사용으로 보지 않게 한다.
__all__ = [
    "CHARACTER_REINFORCEMENT",
    "SCENE_REINFORCEMENT",
    "_VALID_IMAGE_MODELS",
    "characters_block",
    "get_active_image_model",
    "get_bubble_detect",
    "get_bubble_style",
    "get_fixed_characters",
    "get_image_settings",
    "get_style",
]


from bedrock_models import profile_arn  # noqa: E402


# ─────────────────────────────────────────────────────────────
# OpenAI GPT Image — 웹툰 컷 이미지의 유일한 생성 경로(2026-12-07 결정, 스테이블 디퓨전은 폴백으로도 쓰지 않는다)
#
# 발행 파이프라인(frontpage_auto·mustknow_auto)은 pipelines/webtoon/pipeline.py의 _PUBLISH_IMAGE_MODEL로 고정한다.
# 키는 OpenAI 조직 지원 크레딧 키(서비스 계정 lens-webtoon-image-prod, 프로젝트 AI_LENS).
# ─────────────────────────────────────────────────────────────

GPT_IMAGE_MODEL = "gpt-image-2.5-sunburst"
GPT_IMAGE_SIZE = "1536x1024"  # 3:2 가로
GPT_IMAGE_QUALITY = "high"
GPT_IMAGE_SECRET_ID = "ai-labs/openai-webtoon-image"
_GPT_IMAGE_URL = "https://api.openai.com/v1/images/generations"
_GPT_IMAGE_TIMEOUT_S = 300  # 실측 컷당 25~33초. hang만 걸러낸다.

_gpt_image_key: str | None = None

# 공개 단가(USD / 1M 토큰, developers.openai.com 모델 문서, 2026-12-09 확인). 텍스트 출력은 과금되지 않는다.
# 실제 청구 근거가 아니라 로그 집계용 환산값이다(지원 크레딧으로 결제되며 AWS 청구서에는 없다).
_GPT_IMAGE_PRICE = {"text_in": 5.0, "text_in_cached": 1.25, "image_in": 8.0, "image_in_cached": 2.0, "image_out": 30.0}


def _gpt_image_usage_line(usage: dict | None) -> str:
    """응답 `usage`를 한 줄로 만든다. 지금까지는 버려서 컷당 실제 단가를 알 수 없었다(2026-12-09).
    `[bedrock usage]`처럼 CloudWatch Logs Insights로 `[openai image usage]`를 집계한다
    (scripts/ops/lens-daily-cost.py). 필드가 없으면 0으로 두고, usage 자체가 없으면 그렇게 적는다."""
    if not usage:
        return f"    [openai image usage] model={GPT_IMAGE_MODEL} quality={GPT_IMAGE_QUALITY} size={GPT_IMAGE_SIZE} usage=none"
    details = usage.get("input_tokens_details") or {}
    text_in = int(details.get("text_tokens") or 0)
    image_in = int(details.get("image_tokens") or 0)
    cached = int(details.get("cached_tokens") or 0)
    if not text_in and not image_in:
        text_in = int(usage.get("input_tokens") or 0)
    out = int(usage.get("output_tokens") or 0)
    # 캐시 적중분은 어느 입력인지 응답이 나눠 주지 않으므로 텍스트 입력에서 먼저 뺀다(텍스트 프롬프트만 보내는 경로).
    cached_text = min(cached, text_in)
    p = _GPT_IMAGE_PRICE
    usd = (
        (text_in - cached_text) * p["text_in"] + cached_text * p["text_in_cached"]
        + image_in * p["image_in"] + out * p["image_out"]
    ) / 1e6
    return (
        f"    [openai image usage] model={GPT_IMAGE_MODEL} quality={GPT_IMAGE_QUALITY} size={GPT_IMAGE_SIZE}"
        f" in_text={text_in} in_image={image_in} cached={cached} out={out} usd={usd:.4f}"
    )


def _get_gpt_image_key() -> str:
    global _gpt_image_key
    if _gpt_image_key is None:
        import boto3  # noqa: lazy

        sm = boto3.client("secretsmanager", region_name="us-east-1")
        secret = json.loads(sm.get_secret_value(SecretId=GPT_IMAGE_SECRET_ID)["SecretString"])
        _gpt_image_key = secret["OPENAI_API_KEY"]
    return _gpt_image_key


def generate_gpt_image_bytes(prompt: str) -> bytes:
    """OpenAI Images API 1회 호출 — 성공 시 PNG bytes, 실패 시 예외(재시도는 호출부 책임).
    안전 필터 거부(moderation_blocked)는 Bedrock과 같은 "Filter reason: prompt" 문구의 ValueError로
    바꿔 generate_cut_image_to_file()의 프롬프트 순화 재시도를 그대로 탄다."""
    from cost_hold import require_generation_enabled
    require_generation_enabled()
    import urllib.error
    import urllib.request

    body = json.dumps({
        "model": GPT_IMAGE_MODEL,
        "prompt": prompt,
        "size": GPT_IMAGE_SIZE,
        "quality": GPT_IMAGE_QUALITY,
        "n": 1,
    }).encode()
    req = urllib.request.Request(_GPT_IMAGE_URL, data=body, headers={
        "Authorization": f"Bearer {_get_gpt_image_key()}",
        "Content-Type": "application/json",
    })
    try:
        with urllib.request.urlopen(req, timeout=_GPT_IMAGE_TIMEOUT_S) as res:
            data = json.loads(res.read())
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")[:300]
        if "moderation_blocked" in detail:
            raise ValueError(f"GPT Image 안전 필터 거부. Filter reason: prompt ({detail})") from e
        raise RuntimeError(f"GPT Image 생성 실패({e.code}): {detail}") from e
    print(_gpt_image_usage_line(data.get("usage")))
    return base64.b64decode(data["data"][0]["b64_json"])


def _retry_generate_and_write(bytes_fn, out_path: Path, retries: int) -> bool:
    """공통 재시도 + 파일 쓰기 래퍼 — 모델별 생성 호출(bytes_fn)만 다르고
    재시도(12/24/36초 백오프)와 실패 로그는 같다."""
    from cost_hold import GenerationPaused
    for attempt in range(retries):
        try:
            data = bytes_fn()
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_bytes(data)
            return True
        except GenerationPaused:
            raise
        except Exception as e:
            # HTTPError는 래핑된 원인에 남는다. 할당량 오류를 재시도하지 않는다.
            if getattr(e, "code", None) == 429 or getattr(e.__cause__, "code", None) == 429:
                raise
            if attempt < retries - 1:
                wait = (attempt + 1) * 12
                print(f"    ⚠️  오류: {e} → {wait}초 후 재시도...")
                time.sleep(wait)
            else:
                print(f"    ❌ 최종 실패: {e}")
                return False
    return False


# ─────────────────────────────────────────────────────────────
# 컷 이미지 생성 — 단일 정본 디스패치
# ─────────────────────────────────────────────────────────────
#
# admin 실험 패널(services/admin-api/routes/webtoon/generate.py)과 발행 파이프라인
# (pipelines/webtoon/pipeline.py)이 모델 디스패치를 각자 갖고 있으면 admin에서 검증한 모델·원칙이
# 발행에 반영되지 않으므로, 양쪽이 generate_cut_image() 하나를 부른다.
#
# openai_dalle3는 admin 전용 모듈에 의존하고 사업상 사용 불가라 여기 넣지 않으며, admin
# generate.py가 이 함수를 부르기 전에 따로 분기한다.
#
# 생성 결과를 비전 모델로 재검증해 재생성하는 QA 단계는 두지 않는다. "CMS로만 제어된다"는
# 원칙과 맞지 않아 후처리 자체를 제거했다.


def generate_cut_image(
    camera: str,
    scene: str,
    model: str = "gpt_image",
    *,
    has_dialogue: bool = True,
) -> tuple[bytes, list | None]:
    """컷 이미지 1장 생성 — admin 실험 패널과 발행 파이프라인이 공유하는 단일 진입점.
    이미지 모델은 GPT Image 하나뿐이다(스테이블 디퓨전·Nova Canvas는 2026-12-09 삭제). model은 호출부 호환용이며
    알 수 없는 값(옛 발행 문서의 값 등)도 GPT Image로 처리한다.
    사용자가 입력한 camera/scene으로만 제어되도록 고정 인물, 재강조 문구, 화풍(style="")을 붙이지 않는다.
    반환값은 (image_bytes, faces)이며 faces는 항상 None이다. 얼굴 감지 기반 말풍선 배치는
    제거되었고, compose_text.py는 faces가 None이면 균등분할로 배치한다. faces 값은
    compose_text.py 시그니처 호환을 위해 남겼다."""
    from cost_hold import require_generation_enabled
    require_generation_enabled()
    prompt = build_background_prompt(
        camera, scene, style="",
        include_scene_reinforcement=False, include_character_reinforcement=False,
    )
    return generate_gpt_image_bytes(prompt), None


# Bedrock 콘텐츠 필터가 image_prompt 내용 자체를 거부하면("Filter reason: prompt") 같은
# 문장으로 재시도해도 매번 같은 방식으로 거부되므로 일반 재시도는 무의미하다. 어떤 단어가
# 걸렸는지 Bedrock이 알려주지 않아 규칙 기반 사전 필터링도 불가능하다. 그래서 거부 시점에
# 텍스트 모델로 프롬프트를 한 번 순화한 뒤 재시도한다.
_PROMPT_HELPER_MODEL = profile_arn("webtoon_script_sonnet5")  # 발행 각본과 동일한 비용 귀속


def _soften_scene_for_filter(scene: str) -> str:
    """Bedrock 콘텐츠 필터('Filter reason: prompt')에 거부된 image_prompt를
    텍스트 모델로 한 번 순화해서 돌려준다. 실패하면 원문을 그대로
    돌려줘 호출부가 최소한 기존 동작(동일 프롬프트로 재시도)으로
    폴백하게 한다."""
    try:
        from bedrock_client import call_text  # pipelines/common/ — sibling, flat import

        system = (
            "다음은 이미지 생성 요청 프롬프트인데 안전 필터에 거부됐다. "
            "장면의 핵심 구도·소재·색감·NEGATIVE 문구는 최대한 그대로 "
            "유지하되, 실존 인물처럼 읽힐 수 있는 묘사, 신체 부위·통증·"
            "갈등·폭력을 구체적으로 연상시키는 단어만 더 중립적이고 "
            "추상적인 표현으로 바꿔 같은 형식(쉼표로 이어진 영어 구 "
            "나열)으로 다시 써라. 다른 설명 없이 프롬프트 문장만 응답한다."
        )
        rewritten = call_text(system, scene, model=_PROMPT_HELPER_MODEL, max_tokens=600)
        rewritten = rewritten.strip()
        return rewritten or scene
    except Exception as e:  # noqa: BLE001 — 순화 자체가 실패해도 원본으로 계속 진행
        print(f"[webtoon_image] 프롬프트 순화 실패(원문 유지): {type(e).__name__}: {e}")
        return scene


def generate_cut_image_to_file(
    camera: str,
    scene: str,
    model: str,
    out_path: Path,
    *,
    has_dialogue: bool = True,
    retries: int = 3,
) -> tuple[bool, list | None]:
    """generate_cut_image()의 파일 쓰기 + 배치 재시도(12/24/36초 백오프) 래퍼로,
    pipeline.py(자동 발행)가 쓴다. admin 실험 패널은 bytes만 필요해 generate_cut_image()를 직접 쓴다.

    콘텐츠 필터 거부(위 _soften_scene_for_filter 참고)는 한 번만 순화를
    시도한다 — 순화 후에도 걸리면 원래 재시도 루프(백오프)에 맡긴다."""
    from cost_hold import require_generation_enabled
    require_generation_enabled()
    faces_holder: list = [None]
    scene_holder = [scene]
    softened = [False]

    def _once() -> bytes:
        try:
            image_bytes, faces = generate_cut_image(
                camera, scene_holder[0], model,
                has_dialogue=has_dialogue,
            )
        except ValueError as e:
            if "Filter reason: prompt" in str(e) and not softened[0]:
                softened[0] = True
                print("[webtoon_image] 콘텐츠 필터 거부 — 프롬프트 순화 후 재시도")
                scene_holder[0] = _soften_scene_for_filter(scene_holder[0])
                image_bytes, faces = generate_cut_image(
                    camera, scene_holder[0], model,
                    has_dialogue=has_dialogue,
                )
            else:
                raise
        faces_holder[0] = faces
        return image_bytes

    ok = _retry_generate_and_write(_once, out_path, retries)
    return ok, faces_holder[0]
