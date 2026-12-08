#!/usr/bin/env bash
# LENS 미사용 Bedrock 프로필 중 "바로 삭제 가능" 9개를 한 번에 삭제한다.
#
# 사용:
#   AWS_PROFILE=yeonggwang bash scripts/ops/delete-unused-bedrock-profiles.sh          # 점검만(삭제 안 함)
#   AWS_PROFILE=yeonggwang bash scripts/ops/delete-unused-bedrock-profiles.sh --apply  # 점검 통과 시 확인 입력 후 삭제
#
# 안전장치(하나라도 어긋나면 해당 프로필은 삭제하지 않고 중단한다):
#   1. 이름과 ID가 일치하고 태그가 Project=Sedaily-LENS, Status=unused 인가
#   2. 최근 30일 호출 수가 0인가
#   3. 삭제 전에 프로필 정보와 태그를 백업 폴더에 JSON으로 저장
#   4. --apply 일 때 DELETE 를 직접 입력해야 진행
#
# 대상 목록은 docs/worklog/2026-12/2026-12-08-LENS-미사용-Bedrock-프로필-삭제-전-확인.md 의
# "바로 삭제 가능 (9개)" 와 같다. IAM·정책·코드에 참조가 없는 것만 넣었다.
# 되돌리기: 같은 ARN은 되살릴 수 없다. 백업 JSON의 models[0].modelArn 으로 새 프로필을 만들고 같은 태그를 붙인다.
set -euo pipefail

APPLY=0
[[ "${1:-}" == "--apply" ]] && APPLY=1

# 이름 | 리전 | ID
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

BACKUP_DIR="deleted-bedrock-profiles-backup-$(date +%Y%m%d-%H%M%S)"
START="$(date -u -v-30d +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d '30 days ago' +%Y-%m-%dT%H:%M:%SZ)"
END="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

echo "계정: $(aws sts get-caller-identity --query Account --output text)"
echo "모드: $([[ $APPLY -eq 1 ]] && echo '삭제(--apply)' || echo '점검만')"
echo "호출 수 조회 구간: $START ~ $END"
echo

mkdir -p "$BACKUP_DIR"
printf "%-42s %-10s %-14s %-8s %s\n" "프로필" "리전" "ID" "30일호출" "태그"
fail=0
for t in "${TARGETS[@]}"; do
  IFS='|' read -r name region id <<<"$t"

  info="$(aws bedrock get-inference-profile --inference-profile-identifier "$id" --region "$region" --output json 2>/dev/null)" || {
    printf "%-42s %-10s %-14s %s\n" "$name" "$region" "$id" "조회 실패(이미 삭제됐거나 ID 불일치)"; fail=1; continue; }
  read -r arn actual_name <<<"$(printf '%s' "$info" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['inferenceProfileArn'], d['inferenceProfileName'])")"
  tags="$(aws bedrock list-tags-for-resource --resource-arn "$arn" --region "$region" --output json)"
  read -r project status <<<"$(printf '%s' "$tags" | python3 -c "import sys,json; t={x['key']:x['value'] for x in json.load(sys.stdin)['tags']}; print(t.get('Project','-'), t.get('Status','-'))")"
  calls="$(aws cloudwatch get-metric-statistics --region "$region" --namespace AWS/Bedrock --metric-name Invocations \
            --dimensions "Name=ModelId,Value=$id" --start-time "$START" --end-time "$END" --period 2592000 --statistics Sum \
            --query 'sum(Datapoints[].Sum)' --output text)"

  ok="OK"
  [[ "$actual_name" == "$name" ]] || ok="이름 불일치($actual_name)"
  [[ "$project" == "Sedaily-LENS" ]] || ok="Project=$project"
  [[ "$status" == "unused" ]] || ok="Status=$status"
  awk -v c="$calls" 'BEGIN{exit !(c+0==0)}' || ok="30일 호출 ${calls}건"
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
