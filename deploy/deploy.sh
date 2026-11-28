#!/usr/bin/env bash
# Builds the site locally and uploads it to the VPS web root. Nothing is built on the server.
#
# Usage: deploy/deploy.sh <ssh-host> <domain>
#   e.g. deploy/deploy.sh vps weather.example.com
#
# The ssh user needs write access to /var/www/<domain> (see DEPLOY.md, first deploy).
set -euo pipefail

usage="usage: deploy/deploy.sh <ssh-host> <domain>"
host="${1:?$usage}"
domain="${2:?$usage}"

cd "$(dirname "$0")/.."

# GPL-2.0: what is deployed must match the published source, so deploy only committed code.
if [[ -n "$(git status --porcelain)" && "${DEPLOY_ALLOW_DIRTY:-}" != "1" ]]; then
  echo "Uncommitted changes. Commit (and push) first, or set DEPLOY_ALLOW_DIRTY=1." >&2
  exit 1
fi

# GPL-2.0: the deployed site must link to its source code.
source_url="${VITE_SOURCE_URL:-$(grep -E '^VITE_SOURCE_URL=' .env.production 2>/dev/null | cut -d= -f2- || true)}"
if [[ -z "$source_url" ]]; then
  echo "VITE_SOURCE_URL is empty. Set it in .env.production to the public repository URL." >&2
  exit 1
fi

npm ci
npm run check
npm run build

# --delete-after removes files from previous builds only once the new ones are in place.
rsync -avz --delete-after dist/ "${host}:/var/www/${domain}/"

echo "Deployed $(git rev-parse --short HEAD) to https://${domain}/"
