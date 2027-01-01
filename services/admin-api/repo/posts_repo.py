"""cms_posts 쓰기 — PostgreSQL 상시 서버(lens-cms-api) 경유 (v1.21).

2026-08-04~2026-09-09: DynamoDB(sedaily-mbti-cms-posts-dev) 직접 접근이었다.
v1.20에서 공개 읽기 API가 Postgres로 전환되면서 admin이 여전히 DynamoDB에만
쓰던 것이 "새 글이 라이브에 안 보이는" 동기화 버그로 드러나(docs/architecture/
db-changelog/postgres/v1.21-admin-쓰기-전환.md 참조), 이 파일을 Postgres
쪽으로 전환했다.

admin Lambda가 RDS에 직접 붙지 않는다 — VPC를 붙이면 오늘(v1.20) 겪은
Lambda+RDS 문제가 재발할 뿐 아니라 CloudWatch/EventBridge/SSM/revalidate
webhook 같은 이 Lambda의 다른 인터넷 접근까지 깨진다. 대신 이미 RDS와
같은 VPC에서 커넥션 풀을 유지하는 상시 서버(lens-cms-api-prod, EC2)를
내부 API로 호출한다 — services/content-api/admin_posts_repo.py가 실제
쿼리 로직을 갖고 있고, 여기는 그 HTTP 클라이언트일 뿐이다.

공개 API용 읽기 전용 클라이언트는 여전히 별도(services/user-api/clients/
cms_posts_pg_client.py, Lambda) — 그쪽은 이 파일을 import할 수 없다(다른
Lambda 패키지). 쿼리·스키마를 바꾸면 services/content-api/ 쪽도 같이
고친다.
"""
from __future__ import annotations

from shared.cms_http import request as _request


def create(data: dict, created_by: str) -> dict:
    resp = _request("POST", "/admin/posts", body={"data": data, "created_by": created_by})
    return resp["post"]


def get(post_id: str, channel: str | None = None) -> dict | None:
    resp = _request("GET", f"/admin/posts/{post_id}", query={"channel": channel} if channel else None)
    return resp.get("post")


def list_posts(
    status: str | None,
    channel: str | None,
    limit: int = 50,
    date: str | None = None,
) -> list[dict]:
    resp = _request(
        "GET", "/admin/posts",
        query={"status": status, "channel": channel, "limit": limit, "date": date},
    )
    return resp.get("posts", [])


def update(post_id: str, data: dict, channel: str | None = None) -> dict | None:
    resp = _request("PUT", f"/admin/posts/{post_id}", body=data, query={"channel": channel} if channel else None)
    return resp.get("post")


def set_status(post_id: str, status: str) -> dict | None:
    resp = _request("POST", f"/admin/posts/{post_id}/status", body={"status": status})
    return resp.get("post")


def soft_delete(post_id: str) -> bool:
    resp = _request("DELETE", f"/admin/posts/{post_id}")
    return bool(resp.get("ok"))
