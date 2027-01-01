"""관리자용 공개 응답과 키 메타데이터. 원문 값 조회 권한은 필요 없다."""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import HTTPRedirectHandler, build_opener

import boto3
from botocore.config import Config

URLS = {"briefing": "https://my.sedaily.ai/api/briefing?data=latest",
        "live": "https://my.sedaily.ai/api/v4/live", "hub": "https://open.sedaily.ai/api/catalog"}
REGISTRY = json.loads(Path(__file__).with_name("mylens_registry.json").read_text(encoding="utf-8"))
CONFIG = Config(connect_timeout=2, read_timeout=3, retries={"total_max_attempts": 1})


class _Direct(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def public_feed(key):
    with build_opener(_Direct()).open(URLS[key], timeout=5) as res:
        data = json.loads(res.read(8_000_000))
        if not isinstance(data, dict):
            raise ValueError("invalid feed")
        return data


def shared_metadata():
    client = boto3.session.Session().client("secretsmanager", region_name="ap-northeast-2", config=CONFIG)
    names = ["shared/" + suffix for _, suffix, _ in REGISTRY["shared"]]

    def describe(name):
        try:
            return client.describe_secret(SecretId=name)
        except client.exceptions.ResourceNotFoundException:
            return {}
        except Exception:
            return None

    with ThreadPoolExecutor(max_workers=3) as pool:
        return dict(zip(names, pool.map(describe, names)))


def legacy_names():
    client = boto3.session.Session().client("ssm", region_name="ap-northeast-2", config=CONFIG)
    pages = client.get_paginator("describe_parameters").paginate(
        ParameterFilters=[{"Key": "Path", "Option": "OneLevel", "Values": ["/my-lens/prod/"]}])
    return {row["Name"].split("/")[-1] for page in pages for row in page["Parameters"]}


def last_batch_read():
    """Only the latest matching path read, never the CloudTrail payload or per-key access."""
    from datetime import datetime, timedelta, timezone

    client = boto3.session.Session().client("cloudtrail", region_name="ap-northeast-2", config=CONFIG)
    page = client.lookup_events(
        LookupAttributes=[{"AttributeKey": "EventName", "AttributeValue": "GetParametersByPath"}],
        StartTime=datetime.now(timezone.utc) - timedelta(days=7), MaxResults=50)
    for item in page.get("Events", []):
        event = json.loads(item["CloudTrailEvent"])
        params = event.get("requestParameters") or {}
        issuer = event.get("userIdentity", {}).get("sessionContext", {}).get("sessionIssuer", {})
        if (event.get("eventSource") == "ssm.amazonaws.com" and not event.get("errorCode")
                and issuer.get("userName") == "my-lens-server-role"
                and params.get("path", "").rstrip("/") == "/my-lens/prod"
                and params.get("withDecryption") is True):
            return item["EventTime"]
    return None


def catalog():
    """Read the private projection without accessing the collector DB or account records."""
    import os

    bucket = os.environ.get("MYLENS_CATALOG_BUCKET")
    if bucket:
        client = boto3.session.Session().client("s3", config=CONFIG, region_name=os.getenv("MYLENS_CATALOG_REGION"))
        stream = client.get_object(Bucket=bucket, Key="mylens/catalog.json")["Body"]
        try:
            raw = stream.read(4_000_001)
        finally:
            stream.close()
    elif not os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
        file = Path(__file__).resolve().parents[3] / "service/mylens/backend/state/catalog.json"
        if not file.exists():
            return None
        raw = file.read_bytes()
    else:
        return None
    if len(raw) > 4_000_000:
        raise ValueError("catalog size")
    data = json.loads(raw)
    if not isinstance(data.get("series"), list) or not isinstance(data.get("runs"), list):
        raise ValueError("catalog shape")
    return data
