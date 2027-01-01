#!/usr/bin/env bash
# 인자를 주면 작업 중 빠른 검사, 없으면 PR 전체 검사.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PWD/../../node_modules/.bin:$PATH"
# 로컬 편집용. CI는 인자 없이 전체 검사를 실행한다.
if [[ ${1:-} == --changed ]]; then
  shift
  (( $# == 0 )) || { echo "--changed와 파일 경로는 함께 쓸 수 없습니다." >&2; exit 2; }
  changes=$(mktemp)
  trap 'rm -f "$changes"' EXIT
  git diff --relative --no-renames --name-only -z HEAD -- . > "$changes"
  git ls-files --others --exclude-standard -z -- . >> "$changes"
  full=false
  while IFS= read -r -d '' file; do
    case "$file" in
      README.md|CLAUDE.md|AGENTS.md|src/*/README.md|src/README.md) continue ;;
      src/*.ts|src/*.tsx|src/*.js|src/*.jsx)
        if [[ -f "$file" ]]; then set -- "$@" "$file"; else full=true; fi ;;
      *) full=true ;;
    esac
  done < "$changes"
  if [[ $full == true ]]; then
    echo '삭제 또는 소스 외 변경이 있어 웹 전체를 검사합니다.'
    set --
  elif (( $# == 0 )); then
    echo '검사할 웹 변경이 없습니다. 공용 패키지는 별도로 확인하세요.'
    exit 0
  fi
fi
if (( $# )); then
  # service/frontend 기준의 소스 경로. 캐시는 작업 폴더마다 따로 둔다.
  eslint --cache --cache-location .next/cache/lens-eslint -- "$@"
  vitest related --run --passWithNoTests "$@"
  exit
fi

tsc --noEmit &
types=$!
eslint &
lint=$!
vitest run &
tests=$!
result=0
for job in "$types" "$lint" "$tests"; do
  wait "$job" || result=1
done
exit "$result"
