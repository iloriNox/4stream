#!/usr/bin/env bash
set -euo pipefail
DOMAIN=${1:?usage: https.sh <name>.duckdns.org <email>}
EMAIL=${2:?usage: https.sh <name>.duckdns.org <email>}

apt-get install -y -qq certbot
certbot certonly --webroot -w /opt/streamhub/web -d "$DOMAIN" --email "$EMAIL" --agree-tos -n \
  --deploy-hook "systemctl reload nginx"
bash "$(dirname "$0")/install.sh"
