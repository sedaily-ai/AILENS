"""기사 독자 투표 표(post_votes) 날짜별 집계 — lens-cms-api 읽기 전용 호출."""
from __future__ import annotations

from shared import lens_cms_client


def daily() -> dict:
    """{"days": [{date, voters, top: [{slug, voters}]}], "titles": {slug: 제목}}. 날짜는 한국 시간, 각 표의 마지막 투표일 기준."""
    return lens_cms_client.request("GET", "/admin/post-votes/daily")
