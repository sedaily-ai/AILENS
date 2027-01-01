#!/usr/bin/env bash
# 기존 운영 명령 호환
set -euo pipefail
exec bash "$(dirname "$0")/../infra/deploy-admin.sh" frontend
