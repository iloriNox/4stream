#!/usr/bin/env bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
REPO="$(cd "$(dirname "$0")/.." && pwd)"
NGINX_VER=1.30.8
[ "$(id -u)" -eq 0 ] || { echo "sudo"; exit 1; }
# Requirements
apt-get update -qq
apt-get install -y -qq build-essential git curl wget libpcre2-dev libssl-dev zlib1g-dev \
ffmpeg net-tools logrotate socat
# Compile nginx + module RTMP
if ! /usr/local/nginx/sbin/nginx -v 2>&1 | grep -q "nginx/$NGINX_VER"; then
cd /usr/local/src
[ -d nginx-rtmp-module ] || git clone https://github.com/arut/nginx-rtmp-module.git
[ -f "nginx-$NGINX_VER.tar.gz" ] || wget -q "https://nginx.org/download/nginx-$NGINX_VER.tar.gz"
tar xzf "nginx-$NGINX_VER.tar.gz" && cd "nginx-$NGINX_VER"
./configure --prefix=/usr/local/nginx --with-http_ssl_module --with-http_v2_module \
--with-stream --with-stream_ssl_module --add-module=../nginx-rtmp-module
make -j"$(nproc)" && make install
fi
if ! node -v 2>/dev/null | grep -q '^v24\.'; then
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt-get install -y -qq nodejs
fi
# Users
id fourstream >/dev/null 2>&1 || useradd -r -s /usr/sbin/nologin fourstream
mkdir -p /srv/4stream/{vod,hls,dash,rec,uploads} /var/log/4stream/ffmpeg \
/opt/4stream/{web,bin,server,admin} /etc/4stream
chown -R fourstream: /srv/4stream /var/log/4stream /etc/4stream
[ -f /etc/4stream/config.json ] ||
  install -o fourstream -g fourstream -m 600 "$REPO"/conf/config.example.json /etc/4stream/config.json
# Repo -> System
rm -f /usr/local/nginx/conf/*.local.conf
cp "$REPO"/conf/*.conf /usr/local/nginx/conf/
cp "$REPO"/conf/*.service /etc/systemd/system/
cp -r "$REPO"/web/. /opt/4stream/web/
find /opt/4stream/web -type f ! -path "*/.well-known/*" | while read -r f; do
  [ -e "$REPO/web/${f#/opt/4stream/web/}" ] || rm -f "$f"
done
cp -r "$REPO"/server/. /opt/4stream/server/
cp -r "$REPO"/admin/. /opt/4stream/admin/
install -m 644 "$REPO"/conf/logrotate-4stream /etc/logrotate.d/4stream
runuser -u fourstream -- node /opt/4stream/server/config.js
install -m 755 "$REPO"/scripts/record-done.sh /opt/4stream/bin/
mkdir -p /usr/local/nginx/conf/https.d /usr/local/nginx/conf/rtmps.d
rm -f /usr/local/nginx/conf/https.d/*.conf /usr/local/nginx/conf/rtmps.d/*.conf
for cert in /etc/letsencrypt/live/*/fullchain.pem; do
  [ -f "$cert" ] || continue
  domain=$(basename "$(dirname "$cert")")
  sed "s/DOMAIN/$domain/g" "$REPO"/conf/https.template > /usr/local/nginx/conf/https.d/"$domain".conf
  [ -f /usr/local/nginx/conf/rtmps.d/rtmps.conf ] ||
    sed "s/DOMAIN/$domain/g" "$REPO"/conf/rtmps.template > /usr/local/nginx/conf/rtmps.d/rtmps.conf
done
# Verify configuration -> Restart
/usr/local/nginx/sbin/nginx -t
systemctl daemon-reload
systemctl enable --now nginx
systemctl restart nginx
systemctl enable -q 4stream
systemctl restart 4stream
