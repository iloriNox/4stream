#!/usr/bin/env bash
NGX=/usr/local/nginx/sbin/nginx
cd "$(dirname "$0")/.."
ok() { if eval "$2" >/dev/null 2>&1; then echo "OK  $1"; else echo "ERROR  $1"; FAIL=1; fi; }

# Check task
g1() { ok "nginx - module RTMP" "$NGX -V 2>&1 | grep -q nginx-rtmp-module"
       ok "Listening 80"         "ss -ltn | grep -q ':80 '"
       ok "Listening 1935"       "ss -ltn | grep -q ':1935 '"
       ok "nginx is active" "systemctl is-active --quiet nginx"; }
g2() { ok "VOD file sample.mp4"   "test -s /srv/streamhub/vod/sample.mp4"
       ok "VOD over RTMP"         "timeout 20 ffprobe -v error -show_entries format=duration -of csv=p=0 rtmp://127.0.0.1/vod/sample.mp4"
       ok "HLS playlist 200"      "curl -sfI http://localhost/hls/vod-sample/index.m3u8"
       ok "HLS fMP4 segments"     "test -s /srv/streamhub/hls/vod-sample/init.mp4 && test -s /srv/streamhub/hls/vod-sample/seg_000.m4s"
       ok "CORS header"           "curl -sI http://localhost/hls/vod-sample/index.m3u8 | grep -qi access-control-allow-origin"; }
live_on()  { sudo -n rm -f /srv/streamhub/rec/check-* /srv/streamhub/vod/check-*
             bash scripts/fake-live.sh check 14 >/dev/null 2>&1 & sleep 10
             curl -sf http://localhost/hls/live/check/index.m3u8 | grep -q m4s; }
live_off() { wait; sleep 2; curl -sf http://localhost/hls/live/check/index.m3u8 | grep -q ENDLIST; }
g3() { ok "Live script installed"  "test -x /opt/streamhub/bin/live-hls.sh"
       ok "Watch page 200"         "curl -sf http://localhost/watch.html | grep -q watch.js"
       ok "Player module 200"      "curl -sfI http://localhost/js/player.js"
       ok "Live HLS from RTMP"     "live_on"
       ok "ENDLIST when stopped"   "live_off"; }
g4() { ok "RTMPS in FFmpeg"           "ffmpeg -hide_banner -protocols | grep -qw rtmps"
       ok "Test file ignored by git"  "git check-ignore -q conf/restream.local.conf"
       ok "No keys in nginx.conf"     "! grep -Eq 'live2/[A-Za-z0-9]|/rtmp/[A-Za-z0-9]|/app/live_' conf/nginx.conf"; }
g5() { ok "streamhub is active"     "systemctl is-active --quiet streamhub"
       ok "/api/health 200"         "curl -sf localhost/api/health"
       ok "/api/stats JSON"         "curl -sf localhost/api/stats | grep -q streams"
       ok "/stat on localhost"      "curl -sf 127.0.0.1/stat | grep -q nginx_rtmp_version"
       ok "Config file mode 600"    "stat -c %a /etc/streamhub/config.json | grep -qx 600"
       ok "Dashboard page 200"      "curl -sf localhost/dashboard.html | grep -q dashboard.js"
       ok "MP4 recording in vod"    "ls /srv/streamhub/vod/*-*.mp4"; }
# g2() add in G2, g3() in G3, ...

# ---- Check g1 - gN  ----
for i in $(seq 1 "${1#g}"); do                  # Ex: check.sh g4: run g1 - g4
  if declare -F "g$i" >/dev/null; then "g$i"; else echo "ERROR missing g$i"; FAIL=1; fi
done
exit ${FAIL:-0}
