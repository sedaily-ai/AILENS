#!/usr/bin/env bash
# 관리자 수동 배포 진입점. 기존 admin/ 명령도 이 스크립트로 연결된다.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET="${1:-all}"

deploy_frontend() {
  echo "=== apps/admin 배포 ==="
  (cd "$SCRIPT_DIR/../apps/admin" && ./deploy-admin.sh)
}

deploy_backend() {
  echo "=== services/admin-api 배포 ==="
  (cd "$SCRIPT_DIR/../services/admin-api" && ./deploy-admin-api.sh)
}

case "$TARGET" in
  frontend) deploy_frontend ;;
  backend) deploy_backend ;;
  all)
    deploy_frontend
    deploy_backend
    ;;
  *)
    echo "사용법: $0 [frontend|backend|all]" >&2
    exit 1
    ;;
esac

echo "=== admin 배포 완료 (target=$TARGET) ==="
