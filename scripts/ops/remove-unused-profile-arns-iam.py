"""IAM 정책에서 미사용 Bedrock 프로필의 ARN을 뺀다. 기본은 점검만(dry-run), --apply 일 때만 바꾼다.

사용:
  AWS_PROFILE=yeonggwang python3 scripts/ops/remove-unused-profile-arns-iam.py [--group=policy|after-merge]            # 무엇이 빠지는지 보기
  AWS_PROFILE=yeonggwang python3 scripts/ops/remove-unused-profile-arns-iam.py [--group=policy|after-merge] --apply    # 백업 후 적용

- policy(기본): 2026-12-08 정리한 10개(이미 적용됨, 다시 돌리면 0개).
- after-merge: 2026-12-09 코드에서 지운 이미지·gpt6 프로필 9개. PR #315(SD·Nova·gpt6 코드 삭제)를 운영에 배포한 뒤에만 쓴다.
  인라인 정책에서 ARN을 빼고, 랩 이미지 프로필 3개 전용 관리형 정책 sedaily-lens-admin-lab-image-invoke를 admin 역할에서 뗀다
  (정책 자체는 지우지 않는다 — 지우는 것은 사람이 따로).

- 지우는 것은 `application-inference-profile/<ID>` 형식의 ARN뿐이다. 시스템 프로필·foundation-model ARN은 건드리지 않는다.
- 적용 전 현재 정책을 `iam-policy-backup-<시각>/` 에 저장한다(되돌릴 때 같은 파일을 `put-role-policy`에 넣는다).
- 저장소의 `pipelines/*/task-policy.json` 3개는 같은 ARN을 이미 뺀 상태로 맞춰 두었다. 라이브가 저장소와 다르면(드리프트) 라이브 기준으로 뺀다.
- boto3 대신 aws CLI 를 부른다.
"""
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path

APPLY = "--apply" in sys.argv
GROUP = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--group=")), "policy")
if GROUP not in ("policy", "after-merge"):
    raise SystemExit("--group=policy|after-merge")
IDS_POLICY = {
    "6bjkzt0icf74": "lens-podcast-opus-5", "kmkagk616y1c": "lens-podcast-sonnet-46", "izf9wzkcahnq": "lens-textlab-opus-5-5",
    "p28gzlq5kj6s": "lens-video-opus-5", "r9n8dvqc1t0r": "lens-video-sonnet-46", "fo8lxrosnj66": "lens-webtoon-image-remove-background",
    "118crex43ghc": "lens-webtoon-image-style-guide(us-west-2)", "tck49g1f12v9": "lens-webtoon-image-style-transfer",
    "j5kfly25ohjo": "lens-webtoon-script-opus-5", "iqye2pzreccq": "lens-letters-opus-5",
}
IDS_AFTER_MERGE = {
    "uwlacvtlgavh": "lens-textlab-gpt6-astra", "j2pv1qbv1mlb": "lens-textlab-gpt6-sol",
    "jbnsv603bm7x": "lens-webtoon-image-nova-canvas", "5jauvzgplsjx": "lens-webtoon-image-stable-core",
    "htvjnctxyvs1": "lens-webtoon-image-sd-ultra", "52u16muojn2u": "lens-webtoon-image-sd35-large",
    "889ynb3wkz9e": "lens-lab-image-sd-ultra", "ocqja1q7sokg": "lens-lab-image-sd35-large", "6jkq2hvlnetg": "lens-lab-image-stable-core",
}
IDS = IDS_POLICY if GROUP == "policy" else IDS_AFTER_MERGE
# after-merge: 랩 이미지 프로필 3개만 허용하던 관리형 정책(admin 역할에 붙어 있음)
DETACH = [("sedaily-mbti-admin-api-dev-role", "arn:aws:iam::887078546492:policy/sedaily-lens-admin-lab-image-invoke")] if GROUP == "after-merge" else []
# (역할, 인라인 정책 이름)
TARGETS = [
    ("sedaily-lens-frontpage-auto-task-role", "frontpage-auto-access"),
    ("sedaily-lens-mustknow-auto-task-role", "mustknow-auto-access"),
    ("sedaily-lens-issueletter-auto-task-role", "IssueLetterAutoAccess"),
    ("sedaily-mbti-admin-api-dev-role", "AdminPromptTestBedrockInvoke"),
]


def aws(*a):
    r = subprocess.run(["aws", *a, "--output", "json"], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"실패: aws {' '.join(a[:3])}: {r.stderr.strip()[:200]}")
    return json.loads(r.stdout) if r.stdout.strip() else {}


def match(arn):
    for i in IDS:
        if arn.endswith("application-inference-profile/" + i):
            return i
    return None


backup = Path("iam-policy-backup-" + datetime.now().strftime("%Y%m%d-%H%M%S"))
total = 0
plans = []
for role, pol in TARGETS:
    doc = aws("iam", "get-role-policy", "--role-name", role, "--policy-name", pol)["PolicyDocument"]
    removed = []
    new_statements = []
    for st in doc["Statement"]:
        res = st.get("Resource")
        if isinstance(res, str):
            res = [res]
        if not res:
            new_statements.append(st)
            continue
        keep = []
        for arn in res:
            i = match(arn)
            if i:
                removed.append((st.get("Sid", "-"), IDS[i], arn.split(":")[3]))
            else:
                keep.append(arn)
        if keep:
            new_statements.append({**st, "Resource": keep})
        elif len(keep) != len(res):
            print(f"  ! 문장 {st.get('Sid', '-')} 의 Resource 가 비어 문장을 통째로 뺍니다")
    total += len(removed)
    plans.append((role, pol, doc, {**doc, "Statement": new_statements}, removed))
    print(f"\n{role} / {pol}: 빠지는 ARN {len(removed)}개")
    for sid, name, region in removed:
        print(f"   - [{sid}] {name} ({region})")

attached = []
for role, parn in DETACH:
    names = [p["PolicyArn"] for p in aws("iam", "list-attached-role-policies", "--role-name", role).get("AttachedPolicies", [])]
    if parn in names:
        attached.append((role, parn))
        print(f"\n{role}: 관리형 정책 {parn.rsplit('/', 1)[-1]} 를 뗌(정책은 남김)")

print(f"\n그룹 {GROUP}: 합계 {total}개 ARN, 떼는 관리형 정책 {len(attached)}개")
if not APPLY:
    print("점검만 했습니다. 적용하려면 --apply 로 다시 실행하세요.")
    raise SystemExit(0)

backup.mkdir()
for role, pol, old, new, removed in plans:
    if not removed:
        continue
    (backup / f"{role}__{pol}.json").write_text(json.dumps(old, ensure_ascii=False, indent=2), encoding="utf-8")
    aws("iam", "put-role-policy", "--role-name", role, "--policy-name", pol, "--policy-document", json.dumps(new))
    print(f"적용: {role} / {pol}")
for role, parn in attached:
    aws("iam", "detach-role-policy", "--role-name", role, "--policy-arn", parn)
    print(f"뗌: {role} ← {parn.rsplit('/', 1)[-1]} (되돌리기: aws iam attach-role-policy --role-name {role} --policy-arn {parn})")
print(f"백업: {backup}/ (되돌리려면 같은 파일을 aws iam put-role-policy --policy-document file://... 로 다시 넣습니다)")
