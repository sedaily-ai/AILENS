"""선정 실험실 — lens-cms-api 내부 API HTTP 클라이언트 (posts_repo.py와
동일 패턴). 실제 SQL은 services/content-api/selection_repo.py가 갖고
있다 — 여기는 그 내부 API를 부르는 얇은 클라이언트일 뿐이다."""
from __future__ import annotations

from shared.cms_http import request as _request


def list_dates(category: str = "general", limit: int = 30) -> list[str]:
    resp = _request("GET", "/admin/selection-runs/dates", query={"category": category, "limit": limit})
    return resp.get("dates", [])


def get_day(run_date: str, category: str = "general") -> dict:
    return _request("GET", "/admin/selection-runs", query={"date": run_date, "category": category})


def score_article(article_id: int, verdict: str | None, note: str | None, scored_by: str) -> dict | None:
    resp = _request(
        "PATCH", f"/admin/selection-articles/{article_id}/score",
        body={"verdict": verdict, "note": note, "scored_by": scored_by},
    )
    return resp.get("article")
