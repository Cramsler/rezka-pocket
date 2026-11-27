#!/usr/bin/env bash
set -euo pipefail

# Installed by the administrator, outside the writable application container.
cd /opt/rezka-pocket
exec 9>/run/lock/rezka-pocket-deploy.lock
flock -w 600 9
archive=$(mktemp /opt/rezka-pocket/image.XXXXXX.tar)
trap 'rm -f "$archive"' EXIT
gzip -dc > "$archive"

# A deployment key may replace only this application's image, never VPN images.
python3 - "$archive" <<'PY'
import json, sys, tarfile
with tarfile.open(sys.argv[1], 'r:') as archive:
    manifest = json.load(archive.extractfile('manifest.json'))
    if len(manifest) != 1 or manifest[0].get('RepoTags') != ['rezka-pocket:release']:
        raise SystemExit('Expected exactly the rezka-pocket:release image')
PY

previous=$(docker image inspect rezka-pocket:release --format '{{.Id}}' 2>/dev/null || true)
if [[ -n "$previous" ]]; then
  docker image tag "$previous" rezka-pocket:previous
fi
docker load --input "$archive"
compose=(docker compose --project-name rezka-pocket --env-file .env -f compose.yaml)
if "${compose[@]}" up --detach --no-build --wait --wait-timeout 90 pocket; then
  printf 'Rezka Pocket deployment is healthy\n'
else
  if [[ -n "$previous" ]]; then
    docker image tag rezka-pocket:previous rezka-pocket:release
    "${compose[@]}" up --detach --no-build --wait --wait-timeout 90 pocket
    printf 'Deployment failed; restored the previous image\n' >&2
  fi
  exit 1
fi
