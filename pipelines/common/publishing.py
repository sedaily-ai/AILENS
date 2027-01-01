"""frontpage_auto/run.py·mustknow_auto/run.py 공용 발행 헬퍼.

레터 산출물 파싱, 카테고리 매핑, 영상 렌더, 4포맷 생성·업로드·발행을 담당한다.
두 run.py는 서로를 import하지 않는 독립 스크립트이므로, 공통 로직을 이 모듈에 두어
한 번만 고치면 양쪽에 반영되게 한다(복사본 중 한쪽만 고쳐 버그가 남는 문제를 막는다).
"""
from __future__ import annotations

from media_duration import measured_duration
from news_card import make_card
from news_quiz import make_quiz

import importlib.util
import os
import re
import subprocess
import sys
import time
import traceback
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from letter_parse import (  # noqa: F401  (publish_article 과 외부 스크립트가 publishing 에서 가져다 쓴다)
    extract_title_from_lead,
    parse_letter_summary_bullets,
    parse_letter_terms,
    parse_letter_title,
    parse_letters,
)

_ROOT = Path(__file__).resolve().parent.parent  # pipelines/
VIDEO_DIR = _ROOT / "video"
# 신규 발행은 퀴즈만 허용한다. 기존 news·webtoon 값은 자동 전환하지 않는다.
VIDEO_MODE = os.environ.get("VIDEO_MODE", "webtoon").strip().lower()

_NON_SLUG = re.compile(r"[^0-9A-Za-z가-힣]+")

# 분류(대분류·하위 분류)는 common/taxonomy.py의 classify_article()이 정한다(2026-10-09 분류 개편, docs/product/분류체계/README.md).
# 예전의 CATEGORY_MAP·SUBCATEGORY_MAP·display_category()·display_subcategory()는 정치·사회·경제를 분류 없음으로 남기던 규칙이라 없앴다.


def load_module(name: str, file_path: Path):
    """letters/podcast/webtoon이 전부 `pipeline.py`라는 같은 파일명을 써서
    일반 import로는 서로를 가릴 수 있다 — 파일 경로 기준으로 직접 로드."""
    folder = str(file_path.parent)
    if folder not in sys.path:
        sys.path.insert(0, folder)
    spec = importlib.util.spec_from_file_location(name, file_path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def slugify(publish_date: str, headline: str) -> str:
    tail = _NON_SLUG.sub("-", (headline or "").strip()).strip("-")
    base = f"{publish_date}-{tail}" if tail else publish_date
    return base[:80].rstrip("-")


# 레터와 팟캐스트만 병렬화한다. 둘 다 통과하면 한 장 카드를 한 번 조판한다.
# PUBLISH_PARALLEL=0이면 텍스트도 순서대로 처리한다.
PUBLISH_PARALLEL = os.environ.get("PUBLISH_PARALLEL", "1") != "0"


def _warm_up_clients() -> None:
    """병렬 생성 전에, 지연 생성되는 boto3 클라이언트를 메인 스레드에서 미리 만든다.
    boto3 기본 세션은 스레드 안전하지 않아 여러 스레드가 동시에 처음 client()를 만들면 실패할 수 있다.
    만들어진 클라이언트 호출 자체는 스레드 안전하다. 실패해도 각 스레드가 원래대로 만들게 둔다."""
    try:
        import bedrock_client  # noqa: lazy — 호출부가 sys.path 세팅 완료 후 부름

        bedrock_client._get_client()
    except Exception as e:  # noqa: BLE001
        print(f"[publish] boto3 클라이언트 사전 생성 실패(무시하고 진행): {type(e).__name__}: {e}")


# 레터 본문 최소 문단 수·재생성 횟수 — publish_article()의 품질 검사에서 쓴다.
MIN_LETTER_PARAGRAPHS = 6
MAX_LETTER_RETRIES = 2


# 웹툰 각본 시도 횟수(첫 시도 포함). 각본은 이미지 생성 전 단계라 한 번 더 시도하는 비용은 텍스트 호출 1번이다.
# 2026-10-29 2회 → 3회. 2번째부터는 직전 반려 이유를 프롬프트에 붙여 같은 실수를 고치게 한다.
WEBTOON_SCRIPT_ATTEMPTS = 3


def letter_source(article: dict, text: str) -> str:
    """다른 포맷의 입력과 분리하고 기사 날짜를 사건일로 오인하지 않게 한다."""
    date = article.get("report_date")
    return f"[원문 보도일 (사건일과 구분)] {date}\n{text}" if date else text


def compose_article_text(article: dict, facts: str = "") -> str:
    """4포맷이 함께 읽는 입력 파일 내용: 원문 제목·부제 + 본문 + 공용 팩트시트(2026-12-21).

    제목·부제는 신문이 직접 쓴 표기라 원문 근거로 본다. 본문은 "22조 2524억 원"인데 제목이 "22조 급감"처럼
    반올림해 쓴 기사에서, 같은 표기를 쓴 레터·영상이 원문 밖 수치로 반려됐다(12/18 은행 수신 기사 드라이런).
    팩트시트는 모델이 만든 요약이라 claim_guard.original_article 이 잘라내지만 제목·부제는 원문 쪽에 남는다."""
    head = "\n".join(f"[원문 {label}] {value.strip()}" for label, value in
                     (("제목", article.get("title") or ""), ("부제", article.get("sub_title") or "")) if value.strip())
    body = (head + "\n\n" if head else "") + article["content"]
    return body + (f"\n\n---\n[공용 팩트시트]\n{facts}" if facts else "")


def run_webtoon_with_retry(webtoon_mod, name: str, article_path: Path, out_dir: Path, *,
                           log_prefix: str = "publish", penguin: bool = True) -> dict:
    """웹툰 run_article()을 부르고 저장된 각본(1_script.json)을 돌려준다.

    각본이 반려되면(webtoon_mod.StoryboardRejected — 검증 실패·JSON으로 못 읽은 응답) 또는 cuts가 비면
    WEBTOON_SCRIPT_ATTEMPTS번까지 다시 만든다. 재시도는 resume=False로 부른다 —
    resume=True면 첫 시도가 저장한 1_script.json을 그대로 다시 읽어 재시도가 무의미하다.
    마지막 시도의 반려는 그대로 올려 호출부가 웹툰 없이 발행하게 한다."""
    from cost_hold import require_generation_enabled
    require_generation_enabled()
    import json  # noqa: lazy

    webtoon_script: dict = {}
    feedback: str | None = None
    retries = WEBTOON_SCRIPT_ATTEMPTS - 1
    for attempt in range(1, WEBTOON_SCRIPT_ATTEMPTS + 1):
        try:
            webtoon_mod.run_article(name, str(article_path), out_dir, resume=(attempt == 1),
                                    retry_feedback=feedback, penguin=penguin)
        except webtoon_mod.StoryboardRejected as e:
            if attempt == WEBTOON_SCRIPT_ATTEMPTS:
                raise
            print(f"[{log_prefix}] {name} 웹툰 각본 반려({e}) — 재생성 {attempt}/{retries}")
            feedback = str(e)
            continue
        webtoon_script = json.loads((out_dir / name / "1_script.json").read_text(encoding="utf-8"))
        if webtoon_script.get("cuts"):
            break
        print(f"[{log_prefix}] {name} 웹툰 각본에 cuts 없음 — 재생성 {attempt}/{retries}")
        feedback = "각본의 cuts가 비어 있었다."
    return webtoon_script


def clean_source(source_url: str | None) -> str:
    """중복 확인과 CMS 저장에서 같은 원문 주소를 사용한다."""
    return (source_url or "").split("?", 1)[0]


def already_published(source_url: str) -> bool:
    """이 source_url이 이미(다른 파이프라인 포함) 발행됐는지 확인한다.

    쿼리스트링을 떼어낸 뒤 lens-cms-api에 완전일치로 조회한다. publish_article()이
    저장할 때 쓰는 정리 규칙(`split("?")[0]`)과 같다."""
    from lens_cms_client import find_by_source_url  # noqa: lazy

    if not source_url:
        return False
    clean = clean_source(source_url)
    return find_by_source_url(clean) is not None


def sanitize_video_script(script_path: Path) -> int:
    """영상 각본의 자막 배열에서 빈 조각({"text": ""})을 걸러낸다.
    모델이 "강조" 컷의 caption을 빈 text 조각으로 시작하는 배열로 내는 경우가 있고,
    렌더러(Remotion 스키마)는 text 최소 1자를 요구해 렌더 전 검증에서 거부한다.
    빈 조각만 빼면 의미는 그대로다. 걸러낸 조각 수를 돌려준다.
    받침 오타(text_utils.fix_hangul_typos)도 여기서 고친다 — 렌더 전이라 자막·음성·transcript가 같이 맞는다."""
    import json  # noqa: lazy
    from text_utils import fix_hangul_typos  # noqa: lazy

    raw = script_path.read_text(encoding="utf-8")
    fixed, rare = fix_hangul_typos(raw)
    if rare:
        print(f"[video] {script_path.parent.name} 각본 오타 후보 음절(사람 확인 필요): {''.join(rare)}")
    data = json.loads(fixed)
    removed = 0
    for cut in data.get("cuts", []):
        cap = cut.get("caption")
        if isinstance(cap, list):
            kept = [seg for seg in cap if not (isinstance(seg, dict) and not str(seg.get("text", "")).strip())]
            removed += len(cap) - len(kept)
            if kept:
                cut["caption"] = kept
            else:
                cut["caption"] = cut.get("narration") or "—"
    if removed or fixed != raw:
        script_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return removed


def episode_video(name, article, date, script, out_dir, log_prefix):
    """공통 발행과 포맷 복구가 같은 순서로 퀴즈·웹툰 영상을 시도한다."""
    if VIDEO_MODE != "webtoon" or not script.get("cuts"):
        return None
    if str(VIDEO_DIR) not in sys.path:
        sys.path.insert(0, str(VIDEO_DIR))
    from webtoon_video import generate_webtoon_video
    return generate_webtoon_video(
        name, article["content"], article["title"], f"{date[:4]}-{date[4:6]}-{date[6:8]}",
        script, out_dir, log_prefix=log_prefix,
    )


def generate_video(
    name: str, article_path: Path, out_dir: Path, *,
    photo_url: str | None = None, photo_caption: str | None = None,
    log_prefix: str = "publish",
) -> dict | None:
    """성공하면 {"mp4_path": Path, "thumb_path": Path|None} 반환, 팩트
    누락으로 실패하면 None(그 기사는 영상 없이 3/4 포맷만 발행)."""
    from generate_script import generate_script  # pipelines/video/generate_script.py — 호출부가 sys.path 세팅 완료 후 부름

    try:
        script_path = generate_script(
            name, str(article_path), output_root=out_dir, photo_url=photo_url, photo_caption=photo_caption
        )
    except ValueError as e:
        print(f"[{log_prefix}] {name} 영상 각본 생성 실패(사람 확인 필요) — {e}")
        return None
    except Exception:
        print(f"[{log_prefix}] {name} 영상 각본 생성 중 예상 못한 오류:\n{traceback.format_exc()}")
        return None
    n_removed = sanitize_video_script(script_path)
    if n_removed:
        print(f"[{log_prefix}] {name} 영상 각본 정리 — 빈 자막 조각 {n_removed}개 제거")

    # CMS video-settings 발행값(성우·엔진·포맷)을 admin 프롬프트 실험 랩
    # (pipelines/video/render_from_script.py)과 똑같이 반영한다. 재배포 없이 다음 발행 영상부터 적용된다.
    import os

    import video_settings  # pipelines/common/ — 호출부가 sys.path 세팅 완료 후 부름

    settings = video_settings.get_render_settings()
    mp4_path = out_dir / name / "video.mp4"
    try:
        # get_render_env()가 TTS_PROVIDER/TTS_VOICE_ID/TTS_ENGINE(+elevenlabs면 ELEVENLABS_*)을
        # 만든다. render_from_script.py와 같은 로직이다(video_settings.py 참고).
        result = subprocess.run(
            [
                "npm", "run", "render", "--",
                "--input", str(script_path.resolve()),
                "--format", settings["format"],
                "--output", str(mp4_path.resolve()),
                "--voice", settings["voice"],
            ],
            cwd=str(VIDEO_DIR),
            capture_output=True,
            text=True,
            env={**os.environ, **video_settings.get_render_env()},
        )
    except OSError as e:
        print(f"[{log_prefix}] {name} 영상 렌더 실행 자체 실패(npm/ffmpeg 없음?) — {e}")
        return None
    if result.returncode != 0:
        print(f"[{log_prefix}] {name} 영상 렌더 실패:\n{result.stdout[-2000:]}\n{result.stderr[-2000:]}")
        return None

    thumb_path = out_dir / name / "thumb.jpg"
    subprocess.run(
        ["ffmpeg", "-y", "-ss", "2", "-i", str(mp4_path), "-frames:v", "1", str(thumb_path)],
        capture_output=True,
    )
    return {"mp4_path": mp4_path, "thumb_path": thumb_path if thumb_path.exists() else None}


def get_revalidate_secret(session, log_prefix: str = "publish"):
    try:
        return session.client("ssm").get_parameter(
            Name="/sedaily-mbti/ssr-revalidate-secret", WithDecryption=True
        )["Parameter"]["Value"]
    except Exception:
        print(f"[{log_prefix}] revalidate secret 조회 실패 — 이번 실행 내내 캐시 무효화 스킵:\n{traceback.format_exc()}")
        return None


def notify_revalidate(secret, log_prefix: str = "publish") -> None:
    import requests  # noqa: lazy

    try:
        requests.post(
            "https://ailens.sedaily.ai/api/revalidate",
            headers={"Content-Type": "application/json", "X-Revalidate-Secret": secret},
            json={},
            timeout=30,
        )
    except Exception:
        print(f"[{log_prefix}] revalidate 웹훅 실패(콘텐츠는 이미 발행됨):\n{traceback.format_exc()}")


def _generate_letter(article, article_text, name, out_dir, letters_mod, visual_candidates, log_prefix):
    """레터 생성 + 본문 품질 검사. 생성 응답이 잘리거나 파싱에서 본문이 유실되면 리드 한 줄만
    있는 레터가 발행되므로, 문단이 적으면 최대 MAX_LETTER_RETRIES번 재생성하고 그래도 부족하면
    예외로 발행을 보류한다(seen 표시가 안 되어 다음 회차에 다시 후보가 된다). 정상 글은 10문단 안팎이다.
    표로 못 고친 오타 후보 음절(text_utils.fix_hangul_typos)이 남아도 재생성하되, 끝까지 남으면 로그만 남기고 발행한다."""
    from text_utils import find_rare_hangul  # noqa: lazy

    letter_input = out_dir / f"{name}_letter_input.txt"
    letter_input.write_text(letter_source(article, article_text), encoding="utf-8")
    letters_path = letters_mod.run_article(name, str(letter_input), out_dir, visual_out=visual_candidates)
    letters_raw = letters_path.read_text(encoding="utf-8")
    paragraphs = parse_letters(letters_raw)
    rare = find_rare_hangul(letters_raw)
    for _attempt in range(1, MAX_LETTER_RETRIES + 1):
        if len(paragraphs) >= MIN_LETTER_PARAGRAPHS and not rare:
            break
        reason = (f"본문 {len(paragraphs)}문단(최소 {MIN_LETTER_PARAGRAPHS})" if len(paragraphs) < MIN_LETTER_PARAGRAPHS
                  else f"오타 후보 음절 {''.join(rare)}")
        print(f"[{log_prefix}] {name} 레터 {reason} — 재생성 {_attempt}/{MAX_LETTER_RETRIES}")
        letters_path = letters_mod.run_article(name, str(letter_input), out_dir, visual_out=visual_candidates)
        letters_raw = letters_path.read_text(encoding="utf-8")
        paragraphs = parse_letters(letters_raw)
        rare = find_rare_hangul(letters_raw)
    if len(paragraphs) < MIN_LETTER_PARAGRAPHS:
        raise ValueError(f"레터 본문 {len(paragraphs)}문단 — 최소 {MIN_LETTER_PARAGRAPHS}문단 필요, 발행 보류")
    if rare:
        print(f"[{log_prefix}] {name} 레터 오타 후보 음절이 남은 채 발행(사람 확인 필요): {''.join(rare)}")
    return letters_raw, paragraphs


def _letter_title(article, article_text, letters_raw, paragraphs, log_prefix):
    from claim_guard import original_article
    from letter_style import qualifier_problems

    # 정치 기사는 원제 유지. 그 밖에는 검증한 후보를 먼저 쓴다.
    letter_title = None
    try:
        import headline as _headline  # noqa: lazy — 호출부가 sys.path 세팅 완료 후 부름
        picked = _headline.generate(article["title"], article.get("sub_title") or "", "\n".join(paragraphs), article.get("top_category") or "")
        letter_title = picked["title"] if picked else None
    except Exception as e:  # noqa: BLE001 — 제목 생성이 발행을 막으면 안 된다
        print(f"[{log_prefix}] 제목 생성 실패 — 폴백: {e}")
    if letter_title and qualifier_problems(letter_title, original_article(article_text)):
        letter_title = None
    if not letter_title and (article.get("top_category") or "") not in ("정치",):
        letter_title = parse_letter_title(letters_raw) or extract_title_from_lead(paragraphs)
    letter_title = letter_title or article["title"]
    return letter_title


def _letter_visuals(article, paragraphs, visual_candidates, name):
    from letter_visuals import visual_fields
    from letter_diagrams import enrich

    visuals = visual_fields(visual_candidates, article["content"], paragraphs)
    visuals = enrich(visuals, article["content"], paragraphs)
    kinds = [figure["kind"] for group in ("panels", "visuals") for figure in visuals.get(group, [])]
    mode = ",".join(kinds) or ("inline" if "inline_focus" in visuals else "none")
    print(f"[{name}] 레터 시각화 후보={len(visual_candidates)} 표시={mode}")
    return visuals


def _build_post(*, article, letter_title, today_kst, source_url, paper_section, display_order,
                lenses, webtoon_images, needs_video, log_prefix):
    publish_date_iso = f"{today_kst[:4]}-{today_kst[4:6]}-{today_kst[6:8]}"
    # 분류 실패가 발행을 막으면 안 된다 — 모듈을 못 불러오거나 예외가 나도 분류 없음으로 발행하고 나중에 재분류(scripts/reclassify_*.py)로 채운다.
    try:
        from taxonomy import classify_article  # noqa: lazy — 호출부가 sys.path 세팅 완료 후 부름

        category, subcategory = classify_article(article, letter_title, article.get("sub_title") or "")
    except Exception as e:  # noqa: BLE001
        print(f"[{log_prefix}] 분류 실패 — 분류 없이 발행: {e}")
        category, subcategory = None, None
    return {
        "headline": letter_title,
        "subtitle": article["sub_title"],
        "publish_date": publish_date_iso,
        "channels": ["lens"],
        "cover_image_url": webtoon_images[0]["url"] if webtoon_images else None,
        "source_url": clean_source(source_url),
        "editor_id": "AI LENS",
        "display_order": display_order,
        "body_inline": {
            "body": [], "key_points": [], "keywords": [], "images": [],
            "lenses": lenses,
            "photo_image_url": article["photo_url"],
            "category": category,
            "subcategory": subcategory,
            "paper_section": paper_section,
            "display_order": display_order,
            "needs_video": needs_video,
        },
    }


def _report_issues(data, article_text, log_prefix, name):
    # 발행 직전 점검 — 알려 주기만 하고 글을 고치거나 발행을 막지 않는다.
    try:
        import prepublish_check  # noqa: lazy — 호출부가 sys.path 세팅 완료 후 부름

        found = prepublish_check.report(prepublish_check.check_post(data, article_text))
        print(f"[{log_prefix}] {name} 발행 전 점검 — " + (f"사람 확인 필요\n{found}" if found else "걸린 것 없음"))
    except Exception as e:  # noqa: BLE001
        print(f"[{log_prefix}] {name} 발행 전 점검 실패(발행은 계속): {type(e).__name__}: {e}")


def _publish_formats(*, article, article_text, name, log_prefix, out_dir, today_kst,
                     source_url, paper_section, display_order, upload,
                     letters_raw, paragraphs, visual_candidates, podcast_mp3, card, video):
    """업로드와 CMS 기록을 한 번만 실행한다. 생성 재시도에는 포함하지 않는다."""
    from text_utils import strip_code_fence
    from lens_cms_client import create_post, set_status

    webtoon_script, webtoon_bullets, webtoon_images = card
    visuals = _letter_visuals(article, paragraphs, visual_candidates, name)
    letter_summary_bullets = parse_letter_summary_bullets(letters_raw)
    letter_terms = parse_letter_terms(letters_raw)
    letter_title = _letter_title(article, article_text, letters_raw, paragraphs, log_prefix)
    podcast_url = upload(podcast_mp3, f"media/podcast/{log_prefix}/{name}-podcast.mp3")

    # 팟캐스트/영상 스크립트를 접근성용 텍스트로 같이 저장한다. 퀴즈는 실제로 렌더링한 문제와 정답을 제공한다.
    podcast_script_path = out_dir / name / "대본.md"
    podcast_transcript = (
        strip_code_fence(podcast_script_path.read_text(encoding="utf-8"))
        if podcast_script_path.exists() else None
    ) or None

    video_url = thumb_url = None
    video_transcript = None
    status = "published"
    if video:
        video_url = upload(video["mp4_path"], f"media/video/{log_prefix}/{name}-video.mp4")
        if video["thumb_path"]:
            thumb_url = upload(video["thumb_path"], f"media/video/{log_prefix}/{name}-thumb.jpg")
        video_transcript = video["transcript"]
    else:
        status = "published_no_video"

    lenses = [
        {"label": "레터", **visuals, "question": letter_title, "bullets": letter_summary_bullets, "paragraphs": paragraphs,
         "images": [], "video_url": None, "media_url": None, "keywords": letter_terms},
        {"label": "웹툰", "question": webtoon_script.get("core_question") or letter_title, "bullets": webtoon_bullets,
         "paragraphs": [], "images": webtoon_images, "video_url": None, "media_url": None,
         "pending": not webtoon_images},
        {"label": "팟캐스트", "question": letter_title, "bullets": [], "paragraphs": [],
         "images": [], "video_url": None, "media_url": podcast_url, "transcript": podcast_transcript,
         "duration_seconds": measured_duration(podcast_mp3)},
        {"label": "영상", "question": letter_title, "bullets": [], "paragraphs": [],
         "images": [], "video_url": video_url, "media_url": None, "thumbnail_url": thumb_url,
         "pending": video_url is None, "transcript": video_transcript,
         "duration_seconds": measured_duration(video["mp4_path"]) if video_url else None},
    ]

    data = _build_post(article=article, letter_title=letter_title, today_kst=today_kst,
                       source_url=source_url, paper_section=paper_section, display_order=display_order,
                       lenses=lenses, webtoon_images=webtoon_images, needs_video=video is None,
                       log_prefix=log_prefix)
    _report_issues(data, article_text, log_prefix, name)
    post = create_post(data, created_by=log_prefix)
    set_status(post["id"], "published")
    slug = post["slug"]

    print(f"[{log_prefix}] 발행 완료 — {slug} (section={paper_section}, {status})")
    return status


def publish_article(
    article: dict,
    out_dir: Path,
    s3,
    today_kst: str,
    *,
    name: str,
    source_url: str | None,
    paper_section: str | None,
    display_order: int | None,
    log_prefix: str,
    letters_mod,
    podcast_mod,
    results: dict | None = None,
) -> str:
    """4포맷(레터/웹툰/팟캐스트/영상) 생성 + S3 업로드 + lens-cms-api(Postgres) 발행.
    발행 여부 판단(중복확인·임계값·source_url 유효성)은 호출부 책임이다.

    frontpage_auto/run.py::process_article()와 mustknow_auto/run.py::_publish()가 공유하는
    블록이다. 두 호출부가 갈리는 지점(중복확인 시점·source_url 검증·이름 폴백·
    paper_section·display_order·로그 접두사)은 파라미터로 받는다.

    lens 글 하나(4포맷 전부 body_inline.lenses[]에 담아)만 쓴다. webtoon/video/home_player
    채널 조회는 cms_posts_repo.py가 lens publications 행의 rendition 포맷으로 채우므로
    형제 글을 따로 만들면 중복 행이 생긴다.

    name/source_url은 호출부가 확정한 값을 받는다. letters_mod/podcast_mod도
    호출부가 넘긴다 — 두 모듈 파일명이 모두 `pipeline.py`라 `load_module()`이 호출부마다
    다른 이름으로 등록한 별개 인스턴스이기 때문이다.
    """
    from cost_hold import require_publication_ready
    require_publication_ready()
    from letter_style import article_sentence_count, is_brief_article  # noqa: lazy

    # 단신·사진 캡션(3문장 이하)은 레터 대상이 아니다(2026-12-20 레터 점검 기준선 6-4). 모델 호출 전에 거른다.
    # "skipped_brief"는 실패가 아니라 대상 아님이라, 호출부가 seen 표시만 하고 탭 슬롯은 채우지 않는다.
    if is_brief_article(article.get("content") or ""):
        print(f"[{log_prefix}] {name} 단신 제외 — 원문 {article_sentence_count(article.get('content') or '')}문장")
        return "skipped_brief"  # 집계(results[status])는 호출부가 한다

    from facts_extract import extract_facts  # noqa: lazy — 호출부가 sys.path 세팅 완료 후 부름
    from s3_utils import upload_media  # noqa: lazy
    from config import CMS_MEDIA_BUCKET  # noqa: lazy — frontpage_auto/mustknow_auto 둘 다 같은 값

    def _upload(local_path: Path, key: str) -> str:
        return upload_media(s3, local_path, key, CMS_MEDIA_BUCKET)

    # 단계별 소요시간(초). 기사마다 마지막에 한 줄로 찍어 CloudWatch에서 병목을 찾는다.
    timings: dict[str, float] = {}
    started = time.monotonic()

    def _timed(label: str, fn):
        t0 = time.monotonic()
        try:
            return fn()
        finally:
            timings[label] = time.monotonic() - t0

    article_path = out_dir / f"{name}_article.txt"

    visual_candidates: list = []

    def _make_letter() -> tuple[str, list[str]]:
        return _generate_letter(article, article_text, name, out_dir, letters_mod, visual_candidates, log_prefix)

    def _make_podcast() -> Path:
        return podcast_mod.run_article(name, str(article_path), out_dir)

    card_path = None

    def _upload_card(path: Path, key: str) -> str:
        nonlocal card_path
        url = _upload(path, key)
        card_path = path
        return url

    def _make_card() -> tuple[dict, list[str], list[dict]]:
        """CMS의 웹툰 슬롯만 재사용한다. 실패해도 다른 모델·8컷·영상으로 대체하지 않는다."""
        try:
            card = dict(article, letter_raw=letters_raw, card_lines=card_lines)
            return make_card(card, out_dir / "cards", _upload_card, log_prefix)
        except Exception:
            if results is not None:
                results["degraded_no_webtoon"] = results.get("degraded_no_webtoon", 0) + 1
            print(f"[{log_prefix}] {name} 카드 보류\n{traceback.format_exc()}")
            return {}, [], []

    def _make_video() -> dict | None:
        try:
            return make_quiz(article, card_path, out_dir / name / "quiz")
        except Exception as error:
            # 근거·폰트·인코딩 문제가 있어도 다른 모델이나 유료 음성으로 전환하지 않는다.
            print(f"[{log_prefix}] {name} 퀴즈 보류 ({type(error).__name__})")
            return None

    try:
        # 0단계 — 공용 팩트시트(기준일/핵심 숫자/용어/논지)를 원문 뒤에 이어붙여
        # 레터·음성이 같은 파일을 읽게 한다. 실패하면 빈 문자열이라 원문만 쓴다.
        facts = _timed("팩트시트", lambda: extract_facts(article["content"], today_kst))
        article_text = compose_article_text(article, facts)
        article_path.write_text(article_text, encoding="utf-8")

        if PUBLISH_PARALLEL:
            _warm_up_clients()
            # 1단계 — 레터·팟캐스트를 먼저 만든다. 둘은 품질·사실 검사가 있고, 하나라도 떨어지면 기사 발행이 보류된다.
            # 예전에는 네 포맷을 한꺼번에 돌려서, 팟캐스트가 검사에서 떨어져도 이미 돌던 웹툰(각본 + 이미지 8장)과
            # 영상(대본 + 렌더)이 끝까지 만들어진 뒤 버려졌다. 2026-12-07 기준 대본 생성 출력 토큰의 69%가 웹툰 각본·영상
            # 대본이었고, 시도의 절반 넘게가 1단계 검사에서 탈락했다(docs/worklog/2026-12/2026-12-07-발행-생성순서-변경과-팟캐스트-단축.md).
            # 레터가 실패해도 팟캐스트는 이미 돌고 있어 끝까지 만든 뒤 버린다(둘 다 텍스트라 비용이 작다).
            with ThreadPoolExecutor(max_workers=2, thread_name_prefix=f"{log_prefix}-text") as pool:
                f_letter = pool.submit(_timed, "레터", _make_letter)
                f_podcast = pool.submit(_timed, "팟캐스트", _make_podcast)
            letters_raw, paragraphs = f_letter.result()  # 실패하면 여기서 예외 — 2단계를 시작하지 않는다
            podcast_mp3 = f_podcast.result()
        else:
            letters_raw, paragraphs = _timed("레터", _make_letter)
            podcast_mp3 = _timed("팟캐스트", _make_podcast)

        # 원문과 확인한 편집 문안만 사용한다. 신규 카드에 8컷 영상 경로를 연결하지 않는다.
        card_lines = None
        if visual_candidates and isinstance(visual_candidates[-1], dict) and visual_candidates[-1].get("kind") == "card":
            card_lines = visual_candidates.pop().get("items")
        card = _timed("한 장 카드", _make_card)
        video = None
        if VIDEO_MODE == "quiz" and card[2] and card_path is not None:
            video = _timed("영상", _make_video)

        return _timed("업로드·발행", lambda: _publish_formats(
            article=article, article_text=article_text, name=name, log_prefix=log_prefix,
            out_dir=out_dir, today_kst=today_kst, source_url=source_url,
            paper_section=paper_section, display_order=display_order, upload=_upload,
            letters_raw=letters_raw, paragraphs=paragraphs, visual_candidates=visual_candidates,
            podcast_mp3=podcast_mp3, card=card, video=video,
        ))
    finally:
        # 병렬 실행이면 timings에 끝난 순서대로 쌓이므로, 회차 간 비교가 쉽게 고정 순서로 찍는다.
        order = ["팩트시트", "레터", "팟캐스트", "한 장 카드", "영상", "업로드·발행"]
        parts = " / ".join(f"{k} {timings[k]:.0f}초" for k in order if k in timings)
        mode = "텍스트 병렬" if PUBLISH_PARALLEL else "순차"
        print(f"[{log_prefix}] {name} ⏱ {parts} / 합계 {time.monotonic() - started:.0f}초 ({mode})")
