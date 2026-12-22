#!/usr/bin/env bash
# 인자를 주면 작업 중 빠른 검사, 없으면 PR 전체 검사.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PWD/../../node_modules/.bin:$PATH"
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
