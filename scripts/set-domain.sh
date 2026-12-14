#!/usr/bin/env bash
set -euo pipefail
DOMAIN=${1:?usage: set-domain.sh <name>.duckdns.org <project>.vercel.app}
WEB=${2:?usage: set-domain.sh <name>.duckdns.org <project>.vercel.app}
cd "$(dirname "$0")/.."

sed -i "s/[a-z0-9-]*\.duckdns\.org/$DOMAIN/g" web/config.js web/vercel.json scripts/check.sh
sed -i "s/[a-z0-9-][a-z0-9-]*\.vercel\.app\b/$WEB/g" web/config.js conf/security.conf scripts/check.sh
grep -n -e "$DOMAIN" -e "$WEB" web/config.js web/vercel.json conf/security.conf scripts/check.sh
