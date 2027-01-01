"""뉴스 웹툰 파이프라인 — 핵심 엔진.

기사 1건을 받아 8컷 웹툰(이미지 8장 + 세로 스크롤 1장)을 만든다.
흐름은 스크립트+장면 연출(단일 Bedrock 호출) → 컷 이미지 생성 → 출력 크기 조정·외부 설명 표시 → 스티칭이다.
중간 결과(JSON)를 파일로 저장하므로 재실행하면 끝난 단계는 건너뛰고 이어서 진행한다(resume).
텍스트 생성은 Bedrock Claude, 이미지 생성은 OpenAI GPT Image(common/webtoon_image.py)만 쓴다.
"""
import hashlib
import sys, json, re, os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
import ddb_prompt  # pipelines/common/ — letters/podcast와 공용
from bedrock_client import call_text  # 스크립트·장면 연출용
from webtoon_contract import SCRIPT_OUTPUT_ADDENDUM as _SCRIPT_OUTPUT_ADDENDUM, cut_metadata, external_caption, validate_storyboard
from claim_guard import build_numeric_guardrail, build_party_guardrail, unsupported_numeric_claims, unsupported_party_terms  # pipelines/common/
from content_rules import build_content_rules
from content_style import common_problems
from json_extract import extract_json_object  # pipelines/common/ — 공용

import compose_text
from stitch import stitch

from bedrock_models import profile_arn  # noqa: E402
# 스크립트·장면 연출 모델(inference profile lens-webtoon-script-sonnet-5, 이전 lens-webtoon-script-opus-5).
# services/admin-api/routes/prompts.py::_CATEGORY_BEDROCK["webtoon"]과 반드시 같은 ARN을 유지한다.
SCRIPT_MODEL = profile_arn("webtoon_script_sonnet5")  # lens-webtoon-script-sonnet-5 (2026-10-11 Opus 5 → Sonnet 5, 3건 시험 중 2건 통과·1건은 JSON 문법 오류 → loads_lenient 보강)
N_CUTS = 8

# 컷 이미지를 동시에 몇 장까지 생성할지. 컷끼리는 서로의 그림을 참조하지 않고
# 이미지 API 대기가 대부분이라 동시에 돌리면 컷 수만큼 걸리던 시간이 크게 준다. 이미지 API 동시 호출
# 한도를 고려해 4로 둔다. PUBLISH_PARALLEL=0(common/publishing.py)이면 예전처럼 한 장씩 만든다.
_CUT_WORKERS = 1 if os.environ.get("PUBLISH_PARALLEL", "1") == "0" else 4

# 모델 id → webtoon_image.generate_cut_image_to_file() 호출 인자 매핑(run_article()의 컷 루프가 사용).
# 발행 파이프라인이 쓰는 이미지 모델은 아래 _PUBLISH_IMAGE_MODEL 하나다.
_PROVIDER_CONFIG = {
    "gpt_image": dict(retries=3),
}

# 발행 파이프라인(frontpage_auto·mustknow_auto)은 OpenAI GPT Image만 쓴다(2026-12-07, 비용 절감).
# 다른 이미지 모델로 폴백하지 않으며, 문서 값·환경변수·조회 실패와 무관하게 여기서 고정한다.
# 이미지 생성이 3번 실패하면 웹툰 없이 발행(degraded_no_webtoon)한다.
_PUBLISH_IMAGE_MODEL = "gpt_image"


def _resolve_image_model() -> str:
    return _PUBLISH_IMAGE_MODEL

# 이미지 프롬프트 조립과 컷 생성(generate_cut_image_to_file)은 common/webtoon_image.py에 있다.
# admin 이미지 실험 패널과 같은 로직을 공유하기 위해서다.
from webtoon_image import generate_cut_image_to_file

_JSON_INSTRUCTION = (
    "\n\n[응답 형식]\n다른 설명 없이 ```json 코드블록 하나 안에 JSON 객체만 담아 응답한다."
)


# 페르소나·주제 고정 문구 없이 JSON 스키마 준수만 요구한다. 스키마 자체는 저장된 지침(22장)에서 온다.
# services/admin-api/routes/prompts.py::_WEBTOON_SYSTEM_PROMPT와 같은 내용이며, 이 파일은 admin
# script.py::build_script_call의 포크라 원본이 바뀌면 같이 갱신한다.
_SYSTEM_PROMPT = "지시받은 JSON 스키마를 정확히 지켜 응답합니다."


def call_json(prompt: str, debug_path: Path | None = None, max_tokens: int = 4000,
              cached_prefix: str | None = None) -> dict:
    """Bedrock Claude에 JSON 응답을 요청한다.

    max_tokens 기본값 4000은 단순 호출부(generate_meta.py)에 맞춘 값이다. 스크립트+장면 연출은 컷당
    필드가 많아 4000으로는 8컷을 채우기 전에 응답이 잘리므로 run_article()이 더 큰 값을 넘긴다.
    debug_path가 주어지면 파싱 실패 시 원문 응답을 저장한다(성공하면 남기지 않는다).

    temperature는 보내지 않는다. 일부 모델(Opus 5)이 temperature를 거부하며(ValidationException),
    call_text()는 None이면 inferenceConfig에 넣지 않는다.

    cached_prefix는 기사마다 같은 고정 지침이다. prompt 앞에 붙여 보내되 그 사이에 cachePoint를 둬서
    다음 기사부터 지침 부분을 캐시로 읽는다(call_text의 cached_user_prefix)."""
    raw = call_text(_SYSTEM_PROMPT, prompt + _JSON_INSTRUCTION, model=SCRIPT_MODEL, max_tokens=max_tokens,
                    cached_user_prefix=cached_prefix)
    try:
        return extract_json_object(raw)
    except ValueError:
        # 저장한 파일은 Fargate 태스크가 끝나면 사라지므로 사후 확인용으로 원문도 로그(CloudWatch)에 남긴다.
        # 로그가 커지지 않게 2000자로 자른다.
        if debug_path is not None:
            debug_path.parent.mkdir(parents=True, exist_ok=True)
            debug_path.write_text(raw, encoding="utf-8")
        print(f"    [call_json] 파싱 실패 원문(최대 2000자):\n{raw[:2000]}")
        raise


# ─────────────────────────────────────────────────────────────
# 스크립트+장면 연출 단일 호출. services/admin-api/routes/webtoon/script.py의 build_script_call()/
# normalize_cuts()를 이식한 포크다. admin Lambda(flat-copy)와 이 ECS 파이프라인(sys.path 기반)은
# 배포 표면이 달라 코드를 공유할 수 없으므로, 원본이 바뀌면(챕터 번호, 스키마 필드명 등) 이쪽도 같이 갱신한다.
_CHAPTER_HEADER_RE = re.compile(r"^##\s*(\d+)\.\s*.+$", re.MULTILINE)
_KNOWN_GARBAGE_MARKERS = ("### 파일 · 새 파일",)  # admin 편집 UI 라벨이 섞여 들어간 흔적


def _extract_chapters(content: str, chapter_numbers: list[int]) -> str:
    """"## N. 제목" 헤더로 구분된 챕터 중 번호가 일치하는 것만 뽑아 순서대로
    이어붙인다. 같은 번호가 여러 번 나오면 가장 마지막 사본만 쓴다."""
    matches = list(_CHAPTER_HEADER_RE.finditer(content))
    if not matches:
        return content

    starts = [m.start() for m in matches]
    last_start_by_num: dict[int, int] = {}
    for m in matches:
        last_start_by_num[int(m.group(1))] = m.start()

    parts = []
    for num in chapter_numbers:
        start = last_start_by_num.get(num)
        if start is None:
            continue
        end = next((s for s in starts if s > start), len(content))
        chunk = content[start:end]
        for marker in _KNOWN_GARBAGE_MARKERS:
            idx = chunk.find(marker)
            if idx != -1:
                chunk = chunk[:idx].rstrip()
        parts.append(chunk.strip())
    return "\n\n".join(parts)


# 사실분석+장면설계+텍스트화이트리스트+공통이미지스타일 챕터만 — 3단계
# 이미지 화풍/발행 규칙(16~21장) 등 스크립트·장면 연출에 불필요한 챕터는
# 뺀다(admin script.py SCRIPT_CHAPTERS와 동일).
_SCRIPT_CHAPTERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 22]


def _cut_number(d: dict) -> int | None:
    """v11 스키마는 컷 번호를 정수 "cut" 대신 문자열 "cut_id"("cut_01")로 주기도 한다. 둘 다 받으며,
    int로 안 잡히는 문자열·소수 값도 구제한다. admin script.py::_cut_number와 같은 로직이다
    (모델이 8컷 전부 "cut": None을 내는 경우가 실측으로 확인됨)."""
    n = d.get("cut")
    if isinstance(n, bool):
        pass
    elif isinstance(n, int):
        return n
    elif isinstance(n, float) and n.is_integer():
        return int(n)
    elif isinstance(n, str) and n.strip().isdigit():
        return int(n.strip())
    cut_id = d.get("cut_id") or d.get("id")
    if isinstance(cut_id, str):
        digits = "".join(ch for ch in cut_id if ch.isdigit())
        if digits:
            return int(digits)
    return None


def _first_nonempty(*values: object) -> str:
    for v in values:
        if isinstance(v, str) and v.strip():
            return v
    return ""



class StoryboardRejected(ValueError):
    """각본을 쓸 수 없다: 스토리보드 계약(컷 8개·image_prompt·근거 인용 등)을 통과하지 못했거나
    응답을 JSON으로 읽지 못했다.

    이미지 생성 전 단계에서만 낸다. publishing.run_webtoon_with_retry()가 이 예외를 받으면 resume=False로
    각본을 다시 만들며, 2번째 시도부터는 이 예외 문구를 반려 이유로 프롬프트에 붙인다.
    마지막 시도도 실패하면 그대로 올라가 웹툰 없이 발행한다."""


def _normalize_cuts(script: dict) -> list[dict]:
    """단일 호출 결과의 cuts를 이미지 생성·compose_text.py가 기대하는 필드 이름
    (image_prompt/dialogue/title/narration/caption)으로 정규화한다.

    camera/scene 2필드는 image_prompt 하나로 합쳤다(admin script.py::normalize_cuts와 같은 결정).
    _cut_number()가 None이면 배열 순서를 쓴다. 컷 파일명이 `컷{n}.png`라 n이 None이면 8컷이 같은
    파일명에 덮어써진다."""
    validate_storyboard(script)
    cuts = []
    for idx, c in enumerate(script.get("cuts") or [], start=1):
        cut_number = _cut_number(c)
        cuts.append({
            **cut_metadata(script, c),
            "cut": cut_number if cut_number is not None else idx,
            "narration": external_caption(c),
            "caption": _first_nonempty(c.get("caption"), c.get("keyword")),
            "closing_caption": c.get("closing_caption") or "",
            "title": _first_nonempty(c.get("title"), c.get("headline")),
            "title_keyword": c.get("title_keyword") or "",
            "dialogue": [],
            "image_prompt": c.get("image_prompt") or "",
        })
    return cuts


def _reject_unsupported_party_terms(script: dict, article: str) -> None:
    """화면에 나가는 글(제목·내레이션·대사)에 기사 원문에 없는 여야 표현이 있으면 각본을 반려한다.

    2026-12-07 '국민의힘 대표'가 모든 컷에서 '여당 대표'로 쓰인 사고의 재발 방지다. 반려 사유는 다음 시도의
    retry_feedback으로 전달된다. 검사는 발행 파이프라인에서만 한다 — webtoon_contract는 admin Lambda 번들에도
    복사돼 claim_guard를 함께 싣지 않기 때문이다."""
    terms = unsupported_party_terms(_screen_text(script), article)
    if terms:
        raise ValueError(
            f"화면 글에 기사 원문에 없는 여야 표현({', '.join(terms)})이 있습니다. "
            "정당이 여당·야당인지는 원문에 쓰인 경우에만 쓰고, 아니면 정당 이름(예: 국민의힘)으로 적어 주세요."
        )


def _reject_unsupported_numbers(script: dict, article: str) -> None:
    """화면 글(자막·대사·제목)에 원문 밖 수치가 있으면 반려한다(2026-12-21).

    웹툰만 수치 가드가 없어 12/17~19 발행 39편 중 4편에 원문에 없는 금액이 실렸다(레터·팟캐스트·영상은 이미 반려).
    반려는 publishing.run_webtoon_with_retry 가 이유를 붙여 다시 만들게 하고, 끝내 남으면 웹툰 없이 발행한다."""
    bad = unsupported_numeric_claims(_screen_text(script), article)
    if bad:
        raise ValueError(
            f"화면 글에 취재 원문에 없는 수치가 있습니다: {', '.join(bad)}. "
            "원문 표기 그대로 되돌리거나 빼 주세요(반올림·합계·새 비율 금지, 줄여 쓸 때는 '약'을 붙임)."
        )


def _screen_text(script: dict) -> str:
    cuts = script.get("cuts") or []
    return "\n".join(
        [str(script.get(k) or "") for k in ("page_title", "closing_title")]
        + [str(c.get("narration") or "") for c in cuts if isinstance(c, dict)]
        + [str(d.get("line") or "") for c in cuts if isinstance(c, dict) for d in (c.get("dialogue") or []) if isinstance(d, dict)]
    )


def _penguin_story(article, out, resume, retry_feedback):
    from claim_guard import original_article
    from penguin_episode import EDITOR, GUIDE, apply_review, prepare, review_prompt

    source = original_article(article)
    source_id = hashlib.sha256(source.encode()).hexdigest()
    path = out / "1_script.json"
    try:
        script = json.loads(path.read_text(encoding="utf-8")) if resume and path.exists() else None
        if not isinstance(script, dict) or script.get("penguin_source") != source_id:
            prompt = ("[입력 기사]\n" + source + build_numeric_guardrail(source)
                      + build_party_guardrail(source) + build_content_rules())
            if retry_feedback:
                prompt += "\n직전 반려 이유. 고쳐서 전체 재작성하세요. " + retry_feedback[:500]
            script = call_json(prompt, cached_prefix=GUIDE, max_tokens=8000)
        prompts = prepare(script, source)
        review_input = review_prompt(script, source)
        if script.get("penguin_review") != hashlib.sha256(review_input.encode()).hexdigest():
            review = call_json(review_input, cached_prefix=EDITOR, max_tokens=1600)
            apply_review(script, review)
            prompts = prepare(script, source)
            script["penguin_review"] = hashlib.sha256(review_prompt(script, source).encode()).hexdigest()
    except ValueError as exc:
        raise StoryboardRejected(str(exc)) from exc
    script["penguin_source"] = source_id
    path.write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")
    return prompts


def _penguin_art(name, out, prompts, resume):
    # 다른 각본이나 종전의 자막 띠가 있는 이미지는 재사용하지 않는다.
    from PIL import Image

    def render(pair):
        n, prompt = pair
        path = out / f"컷{n}.png"
        stamp = path.with_suffix(".scene")
        digest = hashlib.sha256(prompt.encode()).hexdigest()
        if resume and path.exists() and stamp.exists() and stamp.read_text() == digest:
            try:
                with Image.open(path) as image:
                    if image.format == "PNG" and image.width * 2 == image.height * 3:
                        image.load()
                        return
            except OSError:
                pass  # 손상된 캐시만 다시 그린다.
        temp = path.with_suffix(".partial.png")
        ok, _ = generate_cut_image_to_file("", prompt, _PUBLISH_IMAGE_MODEL, temp,
                                            has_dialogue=False, retries=_PROVIDER_CONFIG[_PUBLISH_IMAGE_MODEL]["retries"])
        if not ok:
            raise RuntimeError(f"{name} 펭귄 컷 {n} 생성 실패")
        with Image.open(temp) as image:
            if image.format != "PNG" or image.width * 2 != image.height * 3:
                raise ValueError(f"{name} 컷 {n} 원화는 3:2 PNG여야 합니다.")
            image.load()
        temp.replace(path)
        stamp.write_text(digest)
        print(f"[{name}] 펭귄 컷 {n} 완료")

    with ThreadPoolExecutor(max_workers=_CUT_WORKERS) as pool:
        list(pool.map(render, enumerate(prompts, 1)))


def run_article(name: str, article_path: str, output_root: Path = Path("."), resume: bool = True,
                 retry_feedback: str | None = None, *, penguin: bool = False):
    """기사 1건 → 8컷 웹툰 전체 파이프라인. name은 출력 폴더명.

    retry_feedback은 직전 각본이 반려된 이유다. 주면 각본 프롬프트 끝(캐시되지 않는 기사 쪽)에 붙인다."""
    from cost_hold import require_generation_enabled
    require_generation_enabled()
    out = output_root / name
    out.mkdir(parents=True, exist_ok=True)
    article = Path(article_path).read_text(encoding="utf-8")
    tag = f"[{name}]"

    if penguin:
        prompts = _penguin_story(article, out, resume, retry_feedback)
        _penguin_art(name, out, prompts, resume)
        return

    # admin 프롬프트 드로어(webtoon 탭)에 저장된 지침. 스크립트+장면 연출 프롬프트를 매번 새로 조립하며,
    # 이 함수 안에서 한 번만 가져온다(스킵 분기보다 위).
    guide = ddb_prompt.load_prompt("webtoon")

    # 스크립트+장면 연출은 admin script.py::build_script_call()과 같은 단일 호출로 처리한다
    # (1·2단계를 나누면 응답이 잘리는 문제가 있었다).
    script_path = out / "1_script.json"
    script = json.loads(script_path.read_text(encoding="utf-8")) if resume and script_path.exists() else None
    if script and script.get("penguin_source"):
        resume = False
    if resume and script:
        print(f"{tag} 스크립트+장면 연출 재사용")
    else:
        print(f"{tag} 스크립트+장면 연출 생성")
        # 지침(기사마다 같음)과 기사 부분을 나눠 보낸다. 모델이 받는 글은 예전 한 문자열과 같고,
        # 그 사이에 cachePoint만 들어간다(2026-10-15 프롬프트 캐싱).
        script_guide = _extract_chapters(guide, _SCRIPT_CHAPTERS)
        script_prompt = (
            "\n\n---\n[지금 할 일]\n위 지침을 참고해서 스크립트와 장면 연출을"
            " 한 번에 만든다.\n\n[입력 기사]\n"
            + article
            + build_numeric_guardrail(article)
            + build_party_guardrail(article)
            + build_content_rules()
            + _SCRIPT_OUTPUT_ADDENDUM
        )
        if retry_feedback:
            script_prompt += (
                "\n\n---\n[직전 시도가 반려된 이유]\n" + retry_feedback[:1000]
                + "\n같은 문제가 없도록 처음부터 다시 작성한다. 기사에 없는 사실은 만들지 않는다."
                " 근거가 정말 부족하면 다시 보류해도 된다."
            )
        # Opus 5는 컷당 영/한 image_prompt를 길게 써서 8000 토큰으로도 8컷을 채우기 전에 멀티바이트 문자
        # 중간에서 응답이 잘렸다(extract_json_object가 읽지 못해 웹툰 실패). services/admin-api/routes/prompts.py::
        # _CATEGORY_BEDROCK["webtoon"]의 max_tokens도 같은 한도로 맞춰 어긋나지 않게 한다.
        try:
            script = call_json(script_prompt, debug_path=out / "1_raw_response.txt", max_tokens=16000,
                               cached_prefix=script_guide)
        except ValueError as e:
            # 잘리거나 문법이 깨진 응답도 각본 반려와 같이 다시 만든다(2026-10-29 전에는 재시도 없이 웹툰을 포기했다).
            raise StoryboardRejected(
                "직전 응답을 JSON으로 읽지 못했다(문법 오류 또는 응답 잘림). JSON 객체 하나만 문법에 맞게 응답한다."
            ) from e
        script_path.write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")

    try:
        notes = validate_storyboard(script, article)
        _reject_unsupported_party_terms(script, article)
        _reject_unsupported_numbers(script, article)
        cuts = _normalize_cuts(script)
    except ValueError as e:
        raise StoryboardRejected(str(e)) from e
    # 4포맷 공통 문체·정보 검수(2026-12-21). 첫 시도에서 걸리면 이유를 붙여 다시 만들고, 재시도에서도 남으면 로그만 남긴다.
    style = common_problems(_screen_text(script), article)
    if style:
        if retry_feedback is None:
            raise StoryboardRejected("공통 검수: " + " / ".join(style))
        print(f"{tag} 공통 검수 미통과로 진행(사람 확인 필요) — {' / '.join(style)}")
    if notes:
        # 컷 번호·근거 번호·한글 제거 같은 보정을 저장해 발행 단계(1_script.json을 다시 읽음)와 재실행이 같은 각본을 쓰게 한다.
        print(f"{tag} 각본 보정·기록: " + " / ".join(notes))
        script_path.write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")

    # 3단계: 이미지 생성
    print(f"{tag} 3단계 이미지 생성 ({N_CUTS}컷)")
    # 이미지 모델은 기사 처리 시작 때 admin 발행 문서에서 한 번 읽는다.
    active_model = _resolve_image_model()

    def _make_cut(cut: dict) -> None:
        n = cut["cut"]
        img_path = out / f"컷{n}.png"
        stamp = img_path.with_suffix(".scene")
        if resume and img_path.exists() and not stamp.exists():
            print(f"{tag} 컷{n} 스킵(존재)")
            return
        print(f"{tag} 컷{n} 생성 중... ({active_model})")
        cfg = _PROVIDER_CONFIG[active_model]
        ok, faces = generate_cut_image_to_file(
            "", cut["image_prompt"], active_model, img_path,
            has_dialogue=False,
            retries=cfg["retries"],
        )
        if ok:
            stamp.unlink(missing_ok=True)
            marker = out / f"컷{n}.textcaption"
            marker.unlink(missing_ok=True)
            try:
                compose_text.compose(img_path, cut, faces,
                                     scale=compose_text.OUTPUT_SCALE)
            except Exception as e:
                print(f"{tag} 컷{n} 자막 띠 합성 실패(그림 밖 설명으로 표시): {e}")
                marker.write_text("1", encoding="utf-8")
        print(f"{tag} 컷{n} {'완료' if ok else '실패'}")

    with ThreadPoolExecutor(max_workers=_CUT_WORKERS, thread_name_prefix=f"{name}-cut") as pool:
        # list()로 결과를 모두 꺼내 컷 하나의 예외가 순차 실행 때처럼 run_article() 밖으로 올라가게 한다.
        list(pool.map(_make_cut, cuts))

    # 세로 스크롤 합치기
    try:
        stitch(out, N_CUTS)
        print(f"{tag} 스크롤 합치기 완료")
    except Exception as e:
        print(f"{tag} 스티칭 실패: {e}")

    print(f"{tag} ==== 전체 완료 ====")
