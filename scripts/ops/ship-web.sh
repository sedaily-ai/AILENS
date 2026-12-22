#!/usr/bin/env bash
# 사용자가 승인한 웹 작업 브랜치의 커밋만 PR로 발행하고, 검사한 커밋을 병합한다.
# 사용법: bash scripts/ops/ship-web.sh <PR 본문 파일>
set -euo pipefail
repo=sedaily-ai/AILENS
body=${1:?PR 본문 파일을 지정하세요}
[[ -s "$body" ]] || exit 2
branch=$(git symbolic-ref --short HEAD)
head=$(git rev-parse HEAD)
case "$(git remote get-url origin)" in
  "https://github.com/$repo.git"|"git@github.com:$repo.git") ;;
  *) echo "origin을 확인하세요." >&2; exit 1 ;;
esac
[[ "$branch" != main && -z "$(git status --porcelain)" ]] || {
  echo "변경을 분리해 커밋한 작업 브랜치에서 실행하세요." >&2; exit 1;
}
git fetch --quiet origin main
base=$(git merge-base HEAD FETCH_HEAD)
git diff --name-only "$base" HEAD | python3 -c '
import sys
paths = sys.stdin.read().splitlines()
allowed = ("service/frontend/", "docs/worklog/")
if not any(p.startswith("service/frontend/") for p in paths) or any(
    not p.startswith(allowed) for p in paths
):
    sys.exit("웹 전용 PR이 아닙니다. 변경 범위에 맞춰 별도 검사하세요.")
'
git push origin "$head:refs/heads/$branch"
pr=$(gh pr list -R "$repo" --base main --head "$branch" --json number --jq '.[0].number // empty')
if [[ -z "$pr" ]]; then
  pr=$(gh pr create -R "$repo" --base main --head "$branch" --title "$(git log -1 --format=%s)" --body-file "$body")
fi
echo "$pr"
# 기존 PR의 이전 검사 또는 아직 생성되지 않은 검사를 성공으로 오인하지 않는다.
for ((i=0; i<180; i++)); do
  info=$(gh pr view "$pr" -R "$repo" --json headRefOid,isDraft,state,mergeable,reviewDecision,statusCheckRollup)
  decision=$(python3 -c '
import json,sys
p=json.load(sys.stdin)
if (p["headRefOid"] != sys.argv[1] or p["isDraft"] or p["state"]!="OPEN"
    or p["mergeable"]=="CONFLICTING" or p["reviewDecision"] in ("CHANGES_REQUESTED","REVIEW_REQUIRED")):
    sys.exit("커밋, 충돌 또는 리뷰 상태를 확인하세요.")
checks=p["statusCheckRollup"]
results=[c.get("conclusion") or c.get("state") for c in checks]
if any(v in ("FAILURE","ERROR","CANCELLED","TIMED_OUT","ACTION_REQUIRED","STARTUP_FAILURE") for v in results):
    sys.exit("검사에 실패해 병합을 중단합니다.")
web=any(c.get("workflowName")=="CI frontend" and c.get("name")=="check" and c.get("conclusion")=="SUCCESS" for c in checks)
print("merge" if web and p["mergeable"]=="MERGEABLE" and all(v=="SUCCESS" for v in results) else "wait")
' "$head" <<<"$info")
  if [[ "$decision" == merge ]]; then
    gh pr merge "$pr" -R "$repo" --merge --match-head-commit "$head"
    gh pr view "$pr" -R "$repo" --json state,url,mergeCommit
    exit 0
  fi
  sleep 8
done
echo "검사 완료를 확인할 수 없어 PR을 열어 두었습니다." >&2
exit 1
