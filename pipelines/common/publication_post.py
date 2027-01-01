"""한 기사에 대한 CMS 저장 데이터 구성, 발행 직전 검사와 상태 변경."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True, kw_only=True)
class Publication:
    name: str
    log_prefix: str
    today_kst: str
    source_url: str | None
    paper_section: str | None
    display_order: int | None


def clean_source(source_url: str | None) -> str:
    """중복 확인과 CMS 저장에서 같은 원문 주소를 사용한다."""
    return (source_url or "").split("?", 1)[0]


def _build_post(publication: Publication, *, article: dict, letter_title: str, lenses: list[dict],
                webtoon_images: list[dict], needs_video: bool) -> dict:
    today_kst = publication.today_kst
    publish_date_iso = f"{today_kst[:4]}-{today_kst[4:6]}-{today_kst[6:8]}"
    # 분류 실패가 발행을 막으면 안 된다 — 모듈을 못 불러오거나 예외가 나도 분류 없음으로 발행하고 나중에 재분류(scripts/reclassify_*.py)로 채운다.
    try:
        from taxonomy import classify_article  # noqa: lazy — 호출부가 sys.path 세팅 완료 후 부름

        category, subcategory = classify_article(article, letter_title, article.get("sub_title") or "")
    except Exception as e:  # noqa: BLE001
        print(f"[{publication.log_prefix}] 분류 실패 — 분류 없이 발행: {e}")
        category, subcategory = None, None
    return {
        "headline": letter_title,
        "subtitle": article["sub_title"],
        "publish_date": publish_date_iso,
        "channels": ["lens"],
        "cover_image_url": webtoon_images[0]["url"] if webtoon_images else None,
        "source_url": clean_source(publication.source_url),
        "editor_id": "AI LENS",
        "display_order": publication.display_order,
        "body_inline": {
            "body": [], "key_points": [], "keywords": [], "images": [],
            "lenses": lenses,
            "photo_image_url": article["photo_url"],
            "category": category,
            "subcategory": subcategory,
            "paper_section": publication.paper_section,
            "display_order": publication.display_order,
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


def save_post(publication: Publication, *, article: dict, article_text: str, letter_title: str,
              lenses: list[dict], webtoon_images: list[dict], needs_video: bool) -> str:
    """상태 변경 실패를 호출부로 전달한다. 여기서 새 글 생성을 반복하지 않는다."""
    from lens_cms_client import create_post, set_status

    data = _build_post(publication, article=article, letter_title=letter_title, lenses=lenses,
                       webtoon_images=webtoon_images, needs_video=needs_video)
    _report_issues(data, article_text, publication.log_prefix, publication.name)
    post = create_post(data, created_by=publication.log_prefix)
    set_status(post["id"], "published")
    return post["slug"]
