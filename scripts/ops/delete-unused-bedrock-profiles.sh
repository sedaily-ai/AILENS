#!/usr/bin/env bash
# LENS 미사용 Bedrock 프로필을 그룹 단위로 한 번에 삭제한다.
#   --group=ready  (기본) 참조가 전혀 없던 9개
#   --group=policy       참조가 IAM 정책에만 남아 있던 10개(IAM 정리 후 사용, 정책에 ID가 남아 있으면 중단)
#   --group=after-merge  2026-12-09 코드에서 지운 이미지(SD·Stable Core·Nova)·gpt6 프로필 9개.
#                        PR #315 운영 배포 → remove-unused-profile-arns-iam.py --group=after-merge --apply 다음에 쓴다.
#                        12/7까지 운영에서 쓰던 SD가 있어 호출 0 조건은 30일 대신 7일로 본다. main 코드나 IAM에 ID가 남아 있으면 중단.
#
# 사용:
#   AWS_PROFILE=yeonggwang bash scripts/ops/delete-unused-bedrock-profiles.sh [--group=ready|policy]            # 점검만(삭제 안 함)
#   AWS_PROFILE=yeonggwang bash scripts/ops/delete-unused-bedrock-profiles.sh [--group=ready|policy] --apply    # 점검 통과 시 확인 입력 후 삭제
#
# 안전장치(하나라도 어긋나면 해당 프로필은 삭제하지 않고 중단한다):
#   1. 이름과 ID가 일치하고 태그가 Project=Sedaily-LENS, Status=unused 인가
#   2. 최근 30일 호출 수가 0인가
#   3. 삭제 전에 프로필 정보와 태그를 백업 폴더에 JSON으로 저장
#   4. --apply 일 때 DELETE 를 직접 입력해야 진행
#
# 대상 목록은 docs/worklog/2026-12/2026-12-08-LENS-미사용-Bedrock-프로필-삭제-전-확인.md 의
# "바로 삭제 가능 (9개)"(ready)와 "정책 정리 후 삭제 (10개)"(policy)와 같다.
# 되돌리기: 같은 ARN은 되살릴 수 없다. 백업 JSON의 models[0].modelArn 으로 새 프로필을 만들고 같은 태그를 붙인다.
set -euo pipefail

APPLY=0
GROUP="ready"
for arg in "$@"; do
  case "$arg" in
    --apply) APPLY=1 ;;
    --group=ready|--group=policy|--group=after-merge) GROUP="${arg#--group=}" ;;
    *) echo "알 수 없는 인자: $arg (사용: [--group=ready|policy|after-merge] [--apply])"; exit 2 ;;
  esac
done

# 이름 | 리전 | ID
# ready : IAM·정책·코드 어디에도 참조가 없던 9개
# policy: 참조가 IAM 정책에만 남아 있던 10개. 2026-12-08 20:31 IAM 정리 후 사용한다(저장소 task-policy.json 정리는 병합과 별개)
if [[ "$GROUP" == "ready" ]]; then
TARGETS=(
  "lens-audit-opus-5-5|us-east-1|zg5mid57xa3b"
  "lens-poc-haiku-4-5|us-east-1|yp6y5rbvb2a1"
  "lens-poc-opus-5-5|us-east-1|nlnptoi66r0v"
  "lens-poc-sonnet-5-5|us-east-1|elyh5ppo1pkm"
  "lens-webtoon-image-style-guide|us-east-1|y8c44h0k0kmg"
  "lens-webtoon-image-inpaint|us-west-2|5gr1ikxn35lx"
  "lens-webtoon-image-conservative-upscale|us-west-2|ly6b7qybwwxg"
  "lens-webtoon-image-conservative-upscale|us-west-2|ua9el0l4ydf9"
  "lens-webtoon-image-conservative-upscale|us-west-2|x1m37677x3zt"
)
elif [[ "$GROUP" == "after-merge" ]]; then
TARGETS=(
  "lens-textlab-gpt6-astra|us-east-1|uwlacvtlgavh"
  "lens-textlab-gpt6-sol|us-east-1|j2pv1qbv1mlb"
  "lens-webtoon-image-nova-canvas|us-east-1|jbnsv603bm7x"
  "lens-webtoon-image-stable-core|us-west-2|5jauvzgplsjx"
  "lens-webtoon-image-sd-ultra|us-west-2|htvjnctxyvs1"
  "lens-webtoon-image-sd35-large|us-west-2|52u16muojn2u"
  "lens-lab-image-sd-ultra|us-west-2|889ynb3wkz9e"
  "lens-lab-image-sd35-large|us-west-2|ocqja1q7sokg"
  "lens-lab-image-stable-core|us-west-2|6jkq2hvlnetg"
)
IAM_POLICIES=(
  "sedaily-lens-frontpage-auto-task-role|frontpage-auto-access"
  "sedaily-lens-mustknow-auto-task-role|mustknow-auto-access"
  "sedaily-mbti-admin-api-dev-role|AdminPromptTestBedrockInvoke"
)
IAM_DOCS=""
for p in "${IAM_POLICIES[@]}"; do
  IFS='|' read -r r n <<<"$p"
  IAM_DOCS+="$(aws iam get-role-policy --role-name "$r" --policy-name "$n" --output json)"
done
# 랩 이미지 3개 전용 관리형 정책이 admin 역할에 붙어 있으면 아직 정리 전이다.
IAM_DOCS+="$(aws iam list-attached-role-policies --role-name sedaily-mbti-admin-api-dev-role --output json)"
# main(운영 배포 기준) 코드에 ID가 남아 있으면 중단한다. 저장소 루트에서 실행해야 한다.
git fetch -q origin main
MAIN_CODE="$(git grep -h -o -E 'uwlacvtlgavh|j2pv1qbv1mlb|jbnsv603bm7x|5jauvzgplsjx|htvjnctxyvs1|52u16muojn2u|889ynb3wkz9e|ocqja1q7sokg|6jkq2hvlnetg' origin/main -- pipelines admin service apps services infra ':!*.md' || true)"
else
TARGETS=(
  "lens-podcast-opus-5|us-east-1|6bjkzt0icf74"
  "lens-podcast-sonnet-46|us-east-1|kmkagk616y1c"
  "lens-textlab-opus-5-5|us-east-1|izf9wzkcahnq"
  "lens-video-opus-5|us-east-1|p28gzlq5kj6s"
  "lens-video-sonnet-46|us-east-1|r9n8dvqc1t0r"
  "lens-webtoon-image-remove-background|us-west-2|fo8lxrosnj66"
  "lens-webtoon-image-style-guide|us-west-2|118crex43ghc"
  "lens-webtoon-image-style-transfer|us-west-2|tck49g1f12v9"
  "lens-webtoon-script-opus-5|us-east-1|j5kfly25ohjo"
  "lens-letters-opus-5|us-east-1|iqye2pzreccq"
)
# 이 그룹은 IAM 정책 정리를 먼저 해야 한다: 아래 4개 인라인 정책에 ID가 남아 있으면 중단한다.
IAM_POLICIES=(
  "sedaily-lens-frontpage-auto-task-role|frontpage-auto-access"
  "sedaily-lens-mustknow-auto-task-role|mustknow-auto-access"
  "sedaily-lens-issueletter-auto-task-role|IssueLetterAutoAccess"
  "sedaily-mbti-admin-api-dev-role|AdminPromptTestBedrockInvoke"
)
IAM_DOCS=""
for p in "${IAM_POLICIES[@]}"; do
  IFS='|' read -r r n <<<"$p"
  IAM_DOCS+="$(aws iam get-role-policy --role-name "$r" --policy-name "$n" --output json)"
done
fi

BACKUP_DIR="deleted-bedrock-profiles-backup-$GROUP-$(date +%Y%m%d-%H%M%S)"
DAYS=30
[[ "$GROUP" == "after-merge" ]] && DAYS=7
START="$(date -u -v-${DAYS}d +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d "$DAYS days ago" +%Y-%m-%dT%H:%M:%SZ)"
END="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

echo "계정: $(aws sts get-caller-identity --query Account --output text)"
echo "그룹: $GROUP (${#TARGETS[@]}개)"
echo "모드: $([[ $APPLY -eq 1 ]] && echo '삭제(--apply)' || echo '점검만')"
echo "호출 수 조회 구간: $START ~ $END"
echo

mkdir -p "$BACKUP_DIR"
printf "%-42s %-10s %-14s %-8s %s\n" "프로필" "리전" "ID" "${DAYS}일호출" "태그"
fail=0
for t in "${TARGETS[@]}"; do
  IFS='|' read -r name region id <<<"$t"

  info="$(aws bedrock get-inference-profile --inference-profile-identifier "$id" --region "$region" --output json 2>/dev/null)" || {
    printf "%-42s %-10s %-14s %s\n" "$name" "$region" "$id" "조회 실패(이미 삭제됐거나 ID 불일치)"; fail=1; continue; }
  read -r arn actual_name <<<"$(printf '%s' "$info" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['inferenceProfileArn'], d['inferenceProfileName'])")"
  tags="$(aws bedrock list-tags-for-resource --resource-arn "$arn" --region "$region" --output json)"
  read -r project status <<<"$(printf '%s' "$tags" | python3 -c "import sys,json; t={x['key']:x['value'] for x in json.load(sys.stdin)['tags']}; print(t.get('Project','-'), t.get('Status','-'))")"
  calls="$(aws cloudwatch get-metric-statistics --region "$region" --namespace AWS/Bedrock --metric-name Invocations \
            --dimensions "Name=ModelId,Value=$id" --start-time "$START" --end-time "$END" --period $((DAYS * 86400)) --statistics Sum \
            --query 'sum(Datapoints[].Sum)' --output text)"

  ok="OK"
  [[ "$actual_name" == "$name" ]] || ok="이름 불일치($actual_name)"
  [[ "$project" == "Sedaily-LENS" ]] || ok="Project=$project"
  [[ "$status" == "unused" ]] || ok="Status=$status"
  awk -v c="$calls" 'BEGIN{exit !(c+0==0)}' || ok="${DAYS}일 호출 ${calls}건"
  if [[ "$GROUP" != "ready" && "$IAM_DOCS" == *"$id"* ]]; then ok="IAM 정책에 ID가 남아 있음"; fi
  if [[ "$GROUP" == "after-merge" && "$IAM_DOCS" == *"sedaily-lens-admin-lab-image-invoke"* ]]; then ok="admin 역할에 랩 이미지 정책이 붙어 있음"; fi
  if [[ "$GROUP" == "after-merge" && "$MAIN_CODE" == *"$id"* ]]; then ok="main 코드에 ID가 남아 있음(PR #315 배포 전)"; fi
  printf "%-42s %-10s %-14s %-8s %s\n" "$name" "$region" "$id" "$calls" "$ok"
  [[ "$ok" == "OK" ]] || fail=1

  # 백업(되돌리기용: 모델 ARN과 태그)
  echo "$info" > "$BACKUP_DIR/${name}_${id}.profile.json"
  echo "$tags" > "$BACKUP_DIR/${name}_${id}.tags.json"
done

echo
echo "백업 폴더: $BACKUP_DIR"
if [[ $fail -ne 0 ]]; then
  echo "점검에 실패한 항목이 있어 중단합니다. 삭제하지 않았습니다."
  exit 1
fi
echo "점검 통과: ${#TARGETS[@]}개 모두 조건을 만족합니다."

if [[ $APPLY -ne 1 ]]; then
  echo "점검만 했습니다. 삭제하려면 --apply 로 다시 실행하세요."
  exit 0
fi

read -r -p "위 ${#TARGETS[@]}개를 삭제합니다. 되돌릴 수 없습니다. 진행하려면 DELETE 를 입력: " answer
[[ "$answer" == "DELETE" ]] || { echo "취소했습니다."; exit 1; }

for t in "${TARGETS[@]}"; do
  IFS='|' read -r name region id <<<"$t"
  aws bedrock delete-inference-profile --inference-profile-identifier "$id" --region "$region"
  echo "삭제함: $name ($region, $id)"
done
echo "완료. 삭제 기록(이름·ID)과 삭제일을 docs/worklog/2026-12/2026-12-08-LENS-미사용-Bedrock-프로필-삭제-전-확인.md 에 적어 두세요."
