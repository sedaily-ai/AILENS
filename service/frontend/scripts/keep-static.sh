#!/usr/bin/env bash
# 현재 빌드의 정적 파일만 다음 실행에 남긴다. 구버전 파일을 누적하거나 덮어쓰지 않는다.
set -euo pipefail
image=${1:?}
snapshot=${2:?}
assets=/app/service/frontend/.next/static
# 배포할 버전의 실제 서버를 확인한 후 공개 정적 파일만 따로 저장한다.
tmp=$(mktemp -d)
container=$(docker run -d -p 127.0.0.1::3000 "$image")
trap 'docker rm -f "$container" >/dev/null' EXIT
address=$(docker port "$container" 3000/tcp)
SMOKE_HOME_ONLY=1 SMOKE_WAIT=2 SMOKE_RETRIES=5 bash "$(dirname "$0")/smoke.sh" "http://$address"
if [[ -d "$snapshot" ]]; then mv "$snapshot" "$tmp/previous"; fi
mkdir -p "$snapshot"
docker cp "$container:$assets/." "$snapshot/"
[[ -d "$tmp/previous" ]] || exit 0

# 이름이 같은 파일은 현재 빌드를 우선한다.
mkdir "$tmp/extra"
python3 - "$tmp/previous" "$snapshot" "$tmp/extra" <<'PY'
from pathlib import Path
import re, shutil, sys
previous, current, extra = map(Path, sys.argv[1:])
for src in previous.rglob('*'):
    rel = src.relative_to(previous)
    if (src.is_symlink() or not src.is_file() or (current / rel).exists()
        or not re.search(r'[0-9a-f]{8,}.*\.(js|css|woff2?)$', src.name)):
        continue
    dest = extra / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dest)
PY
# 로컬 이미지가 있는 기본 Docker 빌더에서 작은 정적 파일 레이어만 추가한다.
docker build --builder "$(docker context show)" -t "$image" -f - "$tmp/extra" <<DOCKER
FROM $image
COPY . $assets/
DOCKER
