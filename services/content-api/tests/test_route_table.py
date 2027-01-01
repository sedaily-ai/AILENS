"""main.py 분리(라우트 모듈화) 회귀 검사: 라우트 수와 정적 경로가 {slug} 경로보다 먼저 매칭되는 순서."""
import os
import sys
from pathlib import Path
from unittest.mock import MagicMock

sys.path.insert(0, str(Path(__file__).parent.parent))
os.environ.setdefault("ADMIN_INTERNAL_TOKEN", "test")
sys.modules.setdefault("db", MagicMock())  # 임포트 시 DB 풀을 만들지 않게 한다

from starlette.routing import Match  # noqa: E402

import main  # noqa: E402


def _endpoint(method, path):
    scope = {"type": "http", "path": path, "method": method, "root_path": "", "query_string": b"", "headers": []}
    for r in main.app.routes:
        if hasattr(r, "methods") and r.matches(scope)[0] == Match.FULL:
            return r.endpoint.__name__
    return None


def test_route_count_includes_account_storage():
    # 165 → 162: 관심사 설정 제거(7d573c50)로 /api/v2/issue-letters/me/interests GET·PUT, /me/feed 3개가 빠졌다.
    # 162 → 159: 완료 판정 다이어트로 /internal/personal/lens/activity·/rewards·/format-preference 3개가 빠졌다.
    # 159 → 158: 저장 문장 관련 글 다이어트로 /internal/personal/lens/sentence-inputs/{sentence_id}가 빠졌다.
    # 158 → 162: 저장한 기사(v1.57) /internal/personal/lens/article-bookmarks 목록·상태·저장·해제 4개가 생겼다.
    # 162 → 155: 기능 다이어트 2차(2026-10-20)로 레터 테스트 메일 1개, 알림 설정·동의 GET·PUT 4개, 웹 푸시 기기 등록·해제 2개가 빠졌다.
    # 155 → 147: 알림 워커 제거(2026-10-20 기능 다이어트)로 /notifications/due GET·POST, context·inputs·candidates·plans·claim·send-claim 8개가 빠졌다.
    # 155 → 156: 관리자용 투표 날짜별 집계 /admin/post-votes/daily 추가.
    # 열람 기록 전체 삭제와 공개 기사 카드·분류 페이지 조회 추가.
    assert len([r for r in main.app.routes if hasattr(r, "methods")]) == 156


def test_feature_diet_2_routes_are_gone():
    assert _endpoint("POST", "/api/v2/issue-letters/subscriptions/test") is None
    assert _endpoint("GET", "/api/v2/issue-letters/subscriptions/preview") == "get_letter_subscription_preview"
    assert _endpoint("POST", "/api/v2/issue-letters/subscriptions") == "post_letter_subscription"
    for method in ("GET", "PUT"):
        for path in ("/internal/personal/lens/notifications/preferences", "/internal/personal/lens/notifications/consent"):
            assert _endpoint(method, path) is None
    assert _endpoint("POST", "/internal/personal/lens/push-subscriptions") is None
    assert _endpoint("DELETE", "/internal/personal/lens/push-subscriptions/x") is None
    # 알림 워커가 쓰던 경로도 워커와 함께 지웠다(2026-10-20 기능 다이어트로 알림 워커 제거).
    for method, path in (("GET", "/internal/personal/lens/notifications/due"),
                         ("POST", "/internal/personal/lens/notifications/due"),
                         ("GET", "/internal/personal/lens/notifications/context"),
                         ("GET", "/internal/personal/lens/notifications/inputs"),
                         ("GET", "/internal/personal/lens/notifications/candidates"),
                         ("POST", "/internal/personal/lens/notifications/plans"),
                         ("POST", "/internal/personal/lens/notifications/claim"),
                         ("POST", "/internal/personal/lens/notifications/send-claim")):
        assert _endpoint(method, path) is None
    # 워커와 함께 쓰던 추천 후보 경로는 대시보드가 쓰므로 남는다.
    assert _endpoint("POST", "/internal/personal/lens/recommendation-candidates") == "recommendation_candidates"


def test_article_bookmark_routes():
    assert _endpoint("GET", "/internal/personal/lens/article-bookmarks") == "article_bookmarks"
    assert _endpoint("GET", "/internal/personal/lens/article-bookmarks/42") == "article_bookmark"
    assert _endpoint("PUT", "/internal/personal/lens/article-bookmarks/42") == "save_article_bookmark"
    assert _endpoint("DELETE", "/internal/personal/lens/article-bookmarks/42") == "remove_article_bookmark"


def test_removed_record_routes_are_gone_but_view_reporting_stays():
    for path in ("/internal/personal/lens/activity", "/internal/personal/lens/rewards", "/internal/personal/lens/format-preference"):
        assert _endpoint("GET", path) is None
    assert _endpoint("POST", "/internal/personal/lens/activity/sessions") == "session"
    assert _endpoint("POST", "/internal/personal/lens/activity/events") == "event"
    assert _endpoint("DELETE", "/internal/personal/lens/activity/history") == "clear_reading_history"
    assert _endpoint("GET", "/internal/personal/lens/recommendation-inputs") == "recommendation_inputs"


def test_history_clear_requires_internal_token(monkeypatch):
    from fastapi.testclient import TestClient
    import activity_repo
    import route_guards
    monkeypatch.setattr(route_guards, '_ADMIN_TOKEN', 'fixture-internal')
    called = []
    monkeypatch.setattr(activity_repo, 'clear_history', lambda owner, payload: called.append((owner, payload)) or {'deleted': True})
    client = TestClient(main.app)
    url = '/internal/personal/lens/activity/history?user_id=fixture-a'
    for headers in ({}, {'X-Internal-Token': 'wrong'}):
        assert client.request('DELETE', url, headers=headers, json={'confirm': True}).status_code == 401
    assert called == []
    assert client.request('DELETE', url, headers={'X-Internal-Token': 'fixture-internal'}, json={'confirm': True}).status_code == 200
    assert called == [('fixture-a', {'confirm': True})]


def test_static_paths_win_over_param_paths():
    assert _endpoint("GET", "/api/v2/issue-letters/bundles") == "issue_letter_bundles"
    assert _endpoint("GET", "/api/v2/issue-letters/editors") == "issue_letter_editors"
    assert _endpoint("GET", "/admin/posts/by-source-url") == "admin_find_post_by_source_url"
    assert _endpoint("GET", "/internal/personal/archives/popular") == "internal_popular_archives"
    assert _endpoint("GET", "/internal/personal/lens/preferences") == "preferences"
    assert _endpoint("GET", "/internal/personal/lens/content/resolve") == "resolve"


def test_latest_cards_are_separate_and_reuse_the_list_cache(monkeypatch):
    assert _endpoint("GET", "/api/v2/posts/cards/latest") == "latest_lens_cards"
    assert _endpoint("GET", "/api/v2/posts/cards") == "get_post"
    monkeypatch.setattr(main, "_list_cache", {})
    load = MagicMock(side_effect=[[], [{"id": "a"}], [{"id": "b"}]])
    monkeypatch.setattr(main.posts_client, "list_lens_cards", load)
    assert main.latest_lens_cards().body == b'{"cards":[]}'
    assert main.latest_lens_cards().body == b'{"cards":[{"id":"a"}]}'
    assert main.latest_lens_cards().body == b'{"cards":[{"id":"a"}]}'
    assert load.call_count == 2
    main._list_cache.clear()
    assert main.latest_lens_cards().body == b'{"cards":[{"id":"b"}]}'


def test_category_page_parameters_and_public_cache(monkeypatch):
    from datetime import date
    from fastapi.testclient import TestClient
    import cms_category_repo
    url = "/api/v2/posts/cards/category"
    assert _endpoint("GET", url) == "category_cards"
    monkeypatch.setattr(main, "_list_cache", {})
    load = MagicMock(return_value={"items": [], "page": 1, "rail": [{"id": "test"}]})
    monkeypatch.setattr(cms_category_repo, "category_page", load)
    client = TestClient(main.app)
    for args in ["slug=invalid", "slug=markets&page=0", "slug=markets&size=200",
                 "slug=markets&start=2026-10-20", "slug=markets&start=2026-10-20&end=2026-10-19"]:
        assert client.get(url + "?" + args).status_code in (404, 422)
    load.assert_not_called()
    for _ in range(2):
        res = client.get(url, params={"slug": "markets", "size": 50})
        assert res.status_code == 200 and res.headers["cache-control"] == "no-store"
    load.assert_called_once_with("시그널", None, None, None, 1, 50)
    client.get(url, params={"slug": "markets", "size": 50, "sub": "IB&Deal"})
    assert load.call_count == 2
    for _ in range(2):
        client.get(url, params={"slug": "finance", "start": "2026-12-01", "end": "2026-12-22"})
    assert load.call_count == 4
    load.assert_called_with("금융", None, date(2026, 12, 1), date(2026, 12, 22), 1, 20)


def test_lens_packed_list_keeps_all_fields_and_separates_cache(monkeypatch):
    import gzip
    from fastapi.testclient import TestClient

    monkeypatch.setattr(main, "_list_cache", {})
    rows = [{"id": str(i), "lenses": [{"bullets": ["기사 요약"], "keywords": ["금리"]}]} for i in range(1000)]
    load = MagicMock(return_value=rows)
    monkeypatch.setattr(main.posts_client, "list_published_posts", load)
    monkeypatch.setitem(main._LIST_SHAPERS, "lens", lambda row: row)
    client = TestClient(main.app)
    url = "/api/v2/posts?channel=lens&limit=1000"
    for _ in range(2):
        packed = client.get(url + "&packed=gzip")
        plain = client.get(url)
        assert packed.headers["content-type"] == "application/gzip"
        assert "content-encoding" not in packed.headers
        assert packed.headers["cache-control"] == "no-store"
        assert plain.headers["content-type"] == "application/json"
        assert gzip.decompress(packed.content) == plain.content
        assert plain.json()["posts"] == rows
    assert load.call_count == 2


def test_packed_option_only_applies_to_large_undated_lens_lists(monkeypatch):
    from fastapi.testclient import TestClient

    monkeypatch.setattr(main, "_list_cache", {})
    monkeypatch.setattr(main.posts_client, "list_published_posts", MagicMock(return_value=[]))
    client = TestClient(main.app)
    for query in ["channel=video&limit=1000", "channel=lens&limit=199", "channel=lens&limit=1000&date=2027-01-01"]:
        response = client.get("/api/v2/posts?packed=gzip&" + query)
        assert response.headers["content-type"] == "application/json"
        assert response.json()["posts"] == []
