"""관리자용 CMS 내부 요청의 인증, 직렬화와 오류 처리."""
from __future__ import annotations

import json
import logging
import os
import urllib.error
import urllib.parse
import urllib.request

from shared.ssm_client import get_secure

logger = logging.getLogger(__name__)

_API_URL = os.environ.get("LENS_CMS_API_URL", "http://13.223.179.151")
_TOKEN_PARAM = os.environ.get("LENS_CMS_API_TOKEN_PARAM", "/sedaily-mbti/admin/lens-cms-api-token")
_TIMEOUT_SECONDS = 8


def request(method: str, path: str, body: dict | None = None, query: dict | None = None) -> dict:
    url = f"{_API_URL}{path}"
    if query:
        qs = "&".join(f"{k}={urllib.parse.quote(str(v))}" for k, v in query.items() if v is not None)
        if qs:
            url = f"{url}?{qs}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": "application/json",
            "X-Internal-Token": get_secure(_TOKEN_PARAM),
        },
        method=method,
    )
    try:
        with urllib.request.urlopen(req, timeout=_TIMEOUT_SECONDS) as res:
            return json.loads(res.read())
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return {}
        body_text = e.read().decode(errors="replace")
        logger.error("lens-cms-api %s %s -> %s", method, path, e.code)
        if e.code == 400:
            # lens_cms_api의 admin_posts_repo.update()가 ValueError로 막은
            # 안전장치(예: lens 번들 통째 덮어쓰기 시도)는 여기서도
            # ValueError로 다시 던져야 routes/posts.py가 e.read()를 두 번
            # 부르지 않고(이미 위에서 소비됨) 그 메시지를 그대로 400으로
            # 돌려줄 수 있다(2026-09-11, 웹툰 스코프 저장 기능).
            try:
                detail = json.loads(body_text).get("detail", body_text)
            except (json.JSONDecodeError, AttributeError):
                detail = body_text
            raise ValueError(detail) from e
        raise
