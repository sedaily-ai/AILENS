import json
from datetime import date, datetime
from urllib.error import HTTPError

from routes import data_health as health


def test_metadata_projection():
    tags = {"ExpiresAt": "2027-01-31", "Provider": "private-example", "Owner": "개발팀"}
    record = {"Tags": [{"Key": k, "Value": v} for k, v in tags.items()], "SecretString": "private-example"}
    rows = health.key_rows({"shared/ecos-api-key": record}, {"ECOS_API_KEY", "private-example"}, date(2027, 1, 1))
    assert rows[0]["owner"] == "개발팀"
    assert rows[0]["issues"] == ["태그 누락 · IssuedBy", "SSM에도 등록", "30일 이내 만료"]
    assert rows[-1]["name"] == "/my-lens/prod/ECOS_API_KEY"
    assert "private-example" not in json.dumps(rows)
    assert rows[1]["issues"] == ["메타데이터 조회 불가"]


def test_stale_data_and_coverage():
    feed = {"market": {"fxDate": "2026-12-24", "fx": 1}, "states": {"market": "live"},
            "aptSale": {"districts": {"강남구": {"month": "2026-10", "medianMan": 1}}}}
    rows = health.feed_rows(feed, {}, datetime(2027, 1, 1, tzinfo=health.KST))
    assert rows[0]["issues"] == ["직전 고시 확인", "기준일 7일 초과"]
    assert rows[0]["collected"] is None
    sale = next(row for row in rows if row["name"] == "아파트 매매")
    assert sale["count"] == 1 and "서울 25개 구 중 일부 누락" in sale["issues"]


def test_partial_failure(monkeypatch):
    def fetch(key):
        if key == "live":
            raise HTTPError("private-example", 503, "private-example", {}, None)
        return {"asOf": "2026-11-18T00:00:00Z", "items": [{}]}

    def denied():
        raise PermissionError("private-example")

    monkeypatch.setattr(health.sources, "public_feed", fetch)
    monkeypatch.setattr(health.sources, "shared_metadata", denied)
    monkeypatch.setattr(health.sources, "legacy_names", lambda: set())
    monkeypatch.setattr(health.sources, "last_batch_read", lambda: None)
    result = health.handle_summary({}, {}, {})
    assert "private-example" not in result["body"]
    assert result["headers"]["Cache-Control"] == "no-store"
    data = json.loads(result["body"])
    assert data["errors"][0] == "MY LENS · HTTP 503"
    assert data["feeds"][0]["count"] == 1
    assert len(data["keys"]) == 6


def test_malformed(monkeypatch):
    monkeypatch.setattr(health.sources, "public_feed", lambda key: {"items": "invalid"})
    monkeypatch.setattr(health.sources, "shared_metadata", dict)
    monkeypatch.setattr(health.sources, "legacy_names", set)
    monkeypatch.setattr(health.sources, "last_batch_read", lambda: None)
    data = json.loads(health.handle_summary({}, {}, {})["body"])
    assert not data["feeds"]
    assert len(data["errors"]) >= 2


def test_published_source_results_are_not_key_authentication():
    publication = health.published({
        "generatedAt": "2026-12-31T21:00:00Z", "mode": "live",
        "sources": [
            {"id": "ecos", "status": "ok", "count": 4, "calls": 0, "note": "private-example"},
            {"id": "seoul_estate", "status": "partial", "count": 24},
            {"id": "seoul_rent", "status": "ok", "count": 25},
            {"id": "other", "status": "private-example"},
        ],
    })
    assert publication["at"] == "2027-01-01 06:00"
    assert publication["rows"][0]["calls"] == 0
    assert "private-example" not in json.dumps(publication)
    rows = health.key_rows({}, {"ECOS_API_KEY", "SEOUL_API_KEY", "BIGKINDS_API_KEY"}, date.today(), publication)
    paths = {r["name"]: r for r in rows}
    assert "result" not in paths["shared/ecos-api-key"]
    assert paths["/my-lens/prod/ECOS_API_KEY"]["result"] == "성공"
    assert paths["/my-lens/prod/SEOUL_API_KEY"]["result"] == "일부 수집 · 성공"
    assert paths["/my-lens/prod/BIGKINDS_API_KEY"]["issues"]


def test_never_report_mock_collection():
    _, error = health._probe(lambda: health.published({"mode": "mock", "sources": []}))
    assert error


def test_batch_read_scoped_to_role_and_path(monkeypatch):
    from types import SimpleNamespace

    def event(hour, role="my-lens-server-role", path="/my-lens/prod/", **extra):
        return {"EventTime": datetime(2027, 1, 1, hour, tzinfo=health.KST),
                "CloudTrailEvent": json.dumps({
                    "userIdentity": {"sessionContext": {"sessionIssuer": {"userName": role}}},
                    "eventSource": "ssm.amazonaws.com", "requestParameters": {"path": path, "withDecryption": True},
                    **extra,
                })}
    events = [event(12, role="other"), event(10, path="/other"), event(9, errorCode="denied"), event(7)]
    client = SimpleNamespace(lookup_events=lambda **kwargs: {"Events": events})
    monkeypatch.setattr(health.sources.boto3.session, "Session",
                        lambda: SimpleNamespace(client=lambda *args, **kwargs: client))
    assert health.sources.last_batch_read().hour == 7


def test_registered_aliases_cover_operations():
    from shared.mylens_operations import SOURCES, USES
    registry = health.sources.REGISTRY
    rows = [row[0] for row in registry["shared"]] + registry["legacy"]
    assert len(rows) == len(set(rows))
    assert {alias for alias, _ in SOURCES.values() if alias} | set(USES) | {"OPINET_API_KEY"} == set(rows)


def test_catalog_projection(monkeypatch):
    data = {"series": [{"code": "yen", "name": "원·엔", "topic": "환전", "source": "ECOS",
                        "cadence": "일", "unit": "원", "points": [["2026-12-31", 900, False]], "note": "private"}],
            "runs": [{"at": "2026-12-31T21:00:00+00:00", "status": "published",
                      "counts": {"ecos": ["ok", 4], "private": ["ok", 1]}}]}
    monkeypatch.setattr(health.sources, "catalog", lambda: data)
    projected = health._catalog()
    assert "private" not in json.dumps(projected)
    assert projected["runs"][0]["at"] == "2027-01-01 06:00"
    assert projected["runs"][0]["sources"][0]["result"] == "성공"


def test_catalog_failure_does_not_block_current_data(monkeypatch):
    monkeypatch.setattr(health.sources, "catalog", lambda: {"series": [{}], "runs": []})
    monkeypatch.setattr(health.sources, "public_feed", lambda key: {"items": [{}], "asOf": "2027-01-01T06:00:00+09:00"})
    monkeypatch.setattr(health.sources, "legacy_names", set)
    monkeypatch.setattr(health.sources, "shared_metadata", dict)
    monkeypatch.setattr(health.sources, "last_batch_read", lambda: None)
    result = json.loads(health.handle_summary({}, {}, {})["body"])
    assert result["catalog"] is None
    assert any("카탈로그" in e for e in result["errors"])
    assert result["feeds"][0]["count"] == 1


def test_catalog_uses_collector_region_and_object(monkeypatch):
    from io import BytesIO
    from types import SimpleNamespace
    monkeypatch.setenv("MYLENS_CATALOG_REGION", "ap-northeast-2")
    monkeypatch.setenv("MYLENS_CATALOG_BUCKET", "bucket-example")
    stream = BytesIO(b'{"series":[],"runs":[]}')

    def client(name, **kwargs):
        assert name == "s3" and kwargs["region_name"] == "ap-northeast-2"

        def read(**params):
            assert params == {"Bucket": "bucket-example", "Key": "mylens/catalog.json"}
            return {"Body": stream}

        return SimpleNamespace(get_object=read)

    monkeypatch.setattr(health.sources.boto3.session, "Session", lambda: SimpleNamespace(client=client))
    assert health.sources.catalog() == {"series": [], "runs": []}
    assert stream.closed
