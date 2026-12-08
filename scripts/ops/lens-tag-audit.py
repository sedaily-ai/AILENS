"""LENS 비용 태그 점검(읽기 전용, AWS 변경 없음).

사용: AWS_PROFILE=yeonggwang python3 scripts/ops/lens-tag-audit.py

- 비용 추적에 필요한 최소 태그 키(Project, Workload)가 LENS 리소스에 있는지 종류별로 센다.
- 확인 대상: Bedrock 프로필(us-east-1·us-west-2), Lambda, ECS(클러스터·서비스·태스크 정의 ACTIVE 리비전),
  S3, DynamoDB, EventBridge 규칙, EC2(lens-cms-api-prod), RDS(lens-postgres-migration-dev), ALB, CloudFront.
- 한계: 이 계정은 SCP로 ce:*(Cost Explorer)가 막혀 있어, 태그가 비용 할당 태그로 활성화됐는지는 확인하지 못한다.
  Polly·OpenAI는 태그를 달 수 없다.
"""
import json
import subprocess
from collections import Counter

R = "us-east-1"
STD = ["Project", "Workload"]
CLOUDFRONT_ID = "E1QS7PY350VHF6"
ACCOUNT = "887078546492"


def aws(*a):
    r = subprocess.run(["aws", *a, "--output", "json"], capture_output=True, text=True, timeout=90)
    return json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else None


def tm(lst, k="Key", v="Value"):
    return {t[k]: t[v] for t in (lst or [])}


rows = []


def add(kind, name, tags):
    rows.append((kind, name, tags or {}))


for region in ("us-east-1", "us-west-2"):
    d = aws("bedrock", "list-inference-profiles", "--type-equals", "APPLICATION", "--region", region) or {}
    for p in d.get("inferenceProfileSummaries", []):
        if p["inferenceProfileName"].startswith(("lens-", "prism-", "front-daily", "seoul-economic")):
            t = aws("bedrock", "list-tags-for-resource", "--resource-arn", p["inferenceProfileArn"], "--region", region) or {}
            add("bedrock", p["inferenceProfileName"], tm(t.get("tags"), "key", "value"))

for f in (aws("lambda", "list-functions", "--region", R) or {}).get("Functions", []):
    if "lens" in f["FunctionName"].lower():
        add("lambda", f["FunctionName"], (aws("lambda", "list-tags", "--resource", f["FunctionArn"], "--region", R) or {}).get("Tags"))

for cl in (aws("ecs", "list-clusters", "--region", R) or {}).get("clusterArns", []):
    add("ecs-cluster", cl.split("/")[-1], tm((aws("ecs", "list-tags-for-resource", "--resource-arn", cl, "--region", R) or {}).get("tags"), "key", "value"))
    for s in (aws("ecs", "list-services", "--cluster", cl, "--region", R) or {}).get("serviceArns", []):
        if "lens" in s.lower():
            add("ecs-service", s.split("/")[-1], tm((aws("ecs", "list-tags-for-resource", "--resource-arn", s, "--region", R) or {}).get("tags"), "key", "value"))
for fam in (aws("ecs", "list-task-definition-families", "--status", "ACTIVE", "--region", R) or {}).get("families", []):
    if "lens" in fam.lower():
        d = aws("ecs", "describe-task-definition", "--task-definition", fam, "--include", "TAGS", "--region", R) or {}
        add("ecs-taskdef", fam, tm(d.get("tags"), "key", "value"))

for b in (aws("s3api", "list-buckets") or {}).get("Buckets", []):
    if "lens" in b["Name"].lower() or "mbti-cms-media" in b["Name"]:
        add("s3", b["Name"], tm((aws("s3api", "get-bucket-tagging", "--bucket", b["Name"]) or {}).get("TagSet")))

for n in (aws("dynamodb", "list-tables", "--region", R) or {}).get("TableNames", []):
    if "lens" in n.lower() or "mbti" in n.lower():
        arn = (aws("dynamodb", "describe-table", "--table-name", n, "--region", R) or {}).get("Table", {}).get("TableArn")
        add("dynamodb", n, tm((aws("dynamodb", "list-tags-of-resource", "--resource-arn", arn, "--region", R) or {}).get("Tags")))

for r in (aws("events", "list-rules", "--region", R) or {}).get("Rules", []):
    if any(k in r["Name"].lower() for k in ("lens", "mustknow", "frontpage")):
        add("events", r["Name"], tm((aws("events", "list-tags-for-resource", "--resource-arn", r["Arn"], "--region", R) or {}).get("Tags")))

# 인프라 계층
for res in (aws("ec2", "describe-instances", "--region", R, "--filters", "Name=tag:Name,Values=lens-cms-api-prod", "Name=instance-state-name,Values=running") or {}).get("Reservations", []):
    for i in res["Instances"]:
        add("ec2", "lens-cms-api-prod", tm(i.get("Tags")))
        for v in (aws("ec2", "describe-volumes", "--region", R, "--filters", f"Name=attachment.instance-id,Values={i['InstanceId']}") or {}).get("Volumes", []):
            add("ebs", v["VolumeId"], tm(v.get("Tags")))
for c in (aws("rds", "describe-db-clusters", "--region", R, "--db-cluster-identifier", "lens-postgres-migration-dev") or {}).get("DBClusters", []):
    add("rds-cluster", c["DBClusterIdentifier"], tm(c.get("TagList")))
for lb in (aws("elbv2", "describe-load-balancers", "--region", R) or {}).get("LoadBalancers", []):
    if "lens" in lb["LoadBalancerName"]:
        t = aws("elbv2", "describe-tags", "--resource-arns", lb["LoadBalancerArn"], "--region", R) or {}
        add("alb", lb["LoadBalancerName"], tm((t.get("TagDescriptions") or [{}])[0].get("Tags")))
cf = aws("cloudfront", "list-tags-for-resource", "--resource", f"arn:aws:cloudfront::{ACCOUNT}:distribution/{CLOUDFRONT_ID}") or {}
add("cloudfront", CLOUDFRONT_ID, tm((cf.get("Tags") or {}).get("Items")))

print(f"총 {len(rows)}개 리소스")
by = {}
for kind, _, t in rows:
    s = by.setdefault(kind, {"전체": 0, **{k: 0 for k in STD}})
    s["전체"] += 1
    for k in STD:
        s[k] += k in t
for kind, s in by.items():
    print(f"{kind:12s} 전체 {s['전체']:3d}  " + "  ".join(f"{k} {s[k]:3d}" for k in STD))
print("\n태그 누락:")
miss = [(k, n, [x for x in STD if x not in t]) for k, n, t in rows if any(x not in t for x in STD)]
for k, n, m in miss:
    print(f"  {k:12s} {n[:52]:52s} 없음={','.join(m)}")
if not miss:
    print("  없음")
print("\nProject 값 분포:", dict(Counter(t.get("Project", "-") for _, _, t in rows)))
