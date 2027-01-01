#!/usr/bin/env bash
# main에서 웹 입력이 더 바뀐 경우에만 오래된 실행을 건너뛴다.
# 얕은 체크아웃이어도 두 트리 비교만 하면 된다. 조회 실패는 배포 실패로 처리한다.
set -euo pipefail
git fetch --quiet --no-tags --depth=1 origin refs/heads/main
# deploy-frontend.yml에서 새 빌드를 시작하지 않는 변경은 진행 중인 배포를 막지 않는다.
inputs=(
  service/frontend packages package.json package-lock.json .dockerignore .github/workflows/deploy-frontend.yml
  ':(exclude,glob)service/frontend/*.md'
  ':(exclude,glob)service/frontend/src/**/README.md'
  ':(exclude,glob)service/frontend/src/**/*.test.ts'
  ':(exclude,glob)packages/domain/src/**/*.test.ts'
)
if git diff --quiet HEAD FETCH_HEAD -- "${inputs[@]}"; then
  echo "current=true" >> "${GITHUB_OUTPUT:?}"
else
  status=$?
  [[ $status == 1 ]] || exit "$status"
  echo "후속 웹 변경이 있어 현재 버전 배포를 생략합니다."
  echo "current=false" >> "${GITHUB_OUTPUT:?}"
fi
