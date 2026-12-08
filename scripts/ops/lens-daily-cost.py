"""LENS 일별 추정 비용을 Workload 태그별로 낸다(읽기 전용, KST 달력일).

사용: python3 scripts/ops/lens-daily-cost.py [일수=7]
- Bedrock: 태그 Project=Sedaily-LENS 인 application inference profile(us-east-1·us-west-2)의 CloudWatch 토큰
  지표(1시간 버킷을 KST 날짜로 합산) × PRICE. 이미지 모델은 호출 수 × IMAGE_PRICE.
- OpenAI 이미지(지원 크레딧, AWS 청구 아님): 발행 태스크 로그의 `[openai image usage] ... usd=` 합계
  (pipelines/common/webtoon_image.py, 2026-12-09부터 기록). 지출 합계에는 넣지 않고 따로 보여 준다.
- 청구서 금액이 아니다. 단가는 콘텐츠 허브 scripts/bedrock-cost-report.py 와 같은 값(2026-12-07 Pricing API).
- Workload 이름 규칙: docs/architecture/비용태깅_규칙.md §9. 태그가 없으면 프로필 이름으로 표시한다.
"""
import json
import subprocess
import sys
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))
ACCOUNT = "887078546492"
PRICE = {  # USD / 1M tokens. cr=캐시 읽기, cw=캐시 쓰기(1h)
    "anthropic.claude-sonnet-5": {"in": 2.2, "out": 11.0, "cr": 0.22, "cw": 4.4},
    "anthropic.claude-haiku-5-5": {"in": 0.11, "out": 0.55, "cr": 0.011, "cw": 0.22},
    "anthropic.claude-sonnet-4-6": {"in": 3.3, "out": 16.5, "cr": 0.33, "cw": 4.125},
}
IMAGE_PRICE = {  # USD / 장 (docs/worklog/2026-10/2026-10-05·10-07 기록 값)
    "stability.stable-image-ultra-v1:1": 0.14,
    "stability.sd3-5-large-v1:0": 0.08,
}
TOKEN_METRICS = {"InputTokenCount": "in", "OutputTokenCount": "out", "CacheReadInputTokenCount": "cr", "CacheWriteInputTokenCount": "cw"}
LOG_GROUPS = ["/ecs/sedaily-lens-frontpage-auto", "/ecs/sedaily-lens-mustknow-auto"]


def aws(*args, region="us-east-1"):
    r = subprocess.run(["aws", *args, "--region", region, "--output", "json"], capture_output=True, text=True, timeout=180)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:300])
    return json.loads(r.stdout) if r.stdout.strip() else {}


def lens_profiles():
    """(리전, 프로필 ID, 이름, 기초 모델, Workload) — Project=Sedaily-LENS 만."""
    out = []
    for region in ("us-east-1", "us-west-2"):
        for p in aws("bedrock", "list-inference-profiles", "--type-equals", "APPLICATION", region=region).get("inferenceProfileSummaries", []):
            tags = {t["key"]: t["value"] for t in aws("bedrock", "list-tags-for-resource", "--resource-arn", p["inferenceProfileArn"], region=region).get("tags", [])}
            if tags.get("Project") != "Sedaily-LENS":
                continue
            model = p["models"][0]["modelArn"].rsplit("/", 1)[-1]
            out.append((region, p["inferenceProfileId"], p["inferenceProfileName"], model, tags.get("Workload") or p["inferenceProfileName"]))
    return out


def hourly_sums(region, ids, metrics, start, end):
    """{(profile_id, metric): {KST날짜: 합계}}"""
    queries = [{"Id": f"q{i}_{j}", "ReturnData": True, "MetricStat": {"Period": 3600, "Stat": "Sum", "Metric": {
        "Namespace": "AWS/Bedrock", "MetricName": m, "Dimensions": [{"Name": "ModelId", "Value": pid}]}}}
        for i, pid in enumerate(ids) for j, m in enumerate(metrics)]
    out = defaultdict(lambda: defaultdict(float))
    for k in range(0, len(queries), 400):
        token = None
        while True:
            args = ["cloudwatch", "get-metric-data", "--start-time", start.isoformat(), "--end-time", end.isoformat(),
                    "--metric-data-queries", json.dumps(queries[k:k + 400])] + (["--next-token", token] if token else [])
            r = aws(*args, region=region)
            for res in r.get("MetricDataResults", []):
                i, j = (int(x) for x in res["Id"][1:].split("_"))
                for ts, v in zip(res["Timestamps"], res["Values"]):
                    day = datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(KST).strftime("%m-%d")
                    out[(ids[i], metrics[j])][day] += v
            token = r.get("NextToken")
            if not token:
                break
    return out


def openai_image_usd(start, end):
    """{KST날짜: (컷 수, usd)} — 로그의 `[openai image usage]` 줄."""
    q = ("fields @timestamp, @message | filter @message like /openai image usage/ "
         "| parse @message /usd=(?<u>[0-9.]+)/ "
         "| stats count(*) as cuts, sum(u) as usd by bin(1h) as hour")
    qid = aws("logs", "start-query", "--log-group-names", *LOG_GROUPS, "--start-time", str(int(start.timestamp())),
              "--end-time", str(int(end.timestamp())), "--query-string", q)["queryId"]
    for _ in range(60):
        time.sleep(2)
        r = aws("logs", "get-query-results", "--query-id", qid)
        if r.get("status") in ("Complete", "Failed", "Cancelled", "Timeout"):
            break
    out = defaultdict(lambda: [0, 0.0])
    for row in r.get("results", []):
        d = {c["field"]: c["value"] for c in row}
        # bin(1h)은 UTC "YYYY-MM-DD HH:MM:SS.mmm" — KST 날짜로 옮긴다.
        day = datetime.strptime(d["hour"][:19], "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc).astimezone(KST).strftime("%m-%d")
        out[day][0] += int(float(d.get("cuts") or 0))
        out[day][1] += float(d.get("usd") or 0)
    return {k: tuple(v) for k, v in out.items()}


def main(days: int):
    end = datetime.now(timezone.utc)
    start = datetime.combine((end.astimezone(KST) - timedelta(days=days - 1)).date(), datetime.min.time(), KST).astimezone(timezone.utc)
    day_keys = [(start.astimezone(KST) + timedelta(days=i)).strftime("%m-%d") for i in range(days)]
    cost = defaultdict(lambda: defaultdict(float))
    profiles = lens_profiles()
    for region in ("us-east-1", "us-west-2"):
        ps = [p for p in profiles if p[0] == region]
        if not ps:
            continue
        ids = [p[1] for p in ps]
        sums = hourly_sums(region, ids, list(TOKEN_METRICS) + ["Invocations"], start, end)
        for _, pid, name, model, workload in ps:
            if model in PRICE:
                for metric, k in TOKEN_METRICS.items():
                    for day, v in sums[(pid, metric)].items():
                        cost[workload][day] += v / 1e6 * PRICE[model][k]
            elif model in IMAGE_PRICE:
                for day, v in sums[(pid, "Invocations")].items():
                    cost[workload][day] += v * IMAGE_PRICE[model]
            elif any(sums[(pid, "Invocations")].values()):
                print(f"단가 없음(합계 제외): {name} {model}", file=sys.stderr)
    workloads = sorted((w for w in cost if any(cost[w].values())), key=lambda w: -sum(cost[w].values()))
    print("Workload".ljust(22) + "".join(d.rjust(9) for d in day_keys) + "     합계")
    for w in workloads:
        print(w[:22].ljust(22) + "".join(f"{cost[w].get(d, 0):9.2f}" for d in day_keys) + f"{sum(cost[w].values()):9.2f}")
    total = {d: sum(cost[w].get(d, 0) for w in workloads) for d in day_keys}
    print("AWS Bedrock 합계".ljust(22) + "".join(f"{total[d]:9.2f}" for d in day_keys) + f"{sum(total.values()):9.2f}")
    img = openai_image_usd(start, end)
    print("OpenAI 이미지(지원금)".ljust(22) + "".join(f"{img.get(d, (0, 0))[1]:9.2f}" for d in day_keys)
          + f"{sum(v[1] for v in img.values()):9.2f}  컷 {sum(v[0] for v in img.values())}")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 7)
