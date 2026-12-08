"""운영 IAM 인라인 정책의 지정 Statement(Sid)에 Bedrock 프로필 ARN을 추가한다(기본은 미리보기).

사용:
  python3 scripts/ops/add-profile-arns-iam.py            # 미리보기(바꾸지 않음)
  python3 scripts/ops/add-profile-arns-iam.py --apply    # 백업 파일을 남기고 put-role-policy

- 저장소 task-policy.json 이 아니라 운영 정책을 읽어 고친다. 저장소 사본은 운영과 어긋나 있어
  (2026-12-09 비교: Statement 다수 차이) 통째로 덮어쓰면 다른 권한이 바뀐다.
- 추가만 한다. 기존 ARN은 지우지 않는다(되돌리기용 lens-letters-sonnet-46 유지).
- 되돌리기: 백업 파일로 aws iam put-role-policy --policy-document file://<백업>.
"""
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ARN = "arn:aws:bedrock:us-east-1:887078546492:application-inference-profile/{}"
NEW = [ARN.format("a6q4x7fvnf8z"), ARN.format("q8r74v4e0uvi")]  # lens-headline-sonnet-46, lens-category-sonnet-46
TARGETS = [  # (역할, 인라인 정책, Sid)
    ("sedaily-lens-frontpage-auto-task-role", "frontpage-auto-access", "TextGenBedrockInvoke"),
    ("sedaily-lens-mustknow-auto-task-role", "mustknow-auto-access", "TextGenBedrockInvoke"),
]


def aws(*a):
    r = subprocess.run(["aws", *a, "--output", "json"], capture_output=True, text=True, timeout=120)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:300])
    return json.loads(r.stdout) if r.stdout.strip() else {}


def main(apply: bool):
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    for role, policy, sid in TARGETS:
        doc = aws("iam", "get-role-policy", "--role-name", role, "--policy-name", policy)["PolicyDocument"]
        stmt = next(s for s in doc["Statement"] if s.get("Sid") == sid)
        res = stmt["Resource"] if isinstance(stmt["Resource"], list) else [stmt["Resource"]]
        add = [a for a in NEW if a not in res]
        print(f"{role}/{policy}/{sid}: 현재 {len(res)}개, 추가 {len(add)}개 {[a.rsplit('/', 1)[-1] for a in add]}")
        if not add or not apply:
            continue
        backup = Path(f"iam-backup-{role}-{policy}-{stamp}.json")
        backup.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
        stmt["Resource"] = res + add
        aws("iam", "put-role-policy", "--role-name", role, "--policy-name", policy, "--policy-document", json.dumps(doc))
        print(f"  적용 완료, 백업 {backup}")
    if not apply:
        print("미리보기만 했다. 적용하려면 --apply")


if __name__ == "__main__":
    main("--apply" in sys.argv)
