#!/usr/bin/env bash
NGX=/usr/local/nginx/sbin/nginx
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
# g2() add in G2, g3() in G3, ...

# ---- Check g1 - gN  ----
for i in $(seq 1 "${1#g}"); do                  # Ex: check.sh g4: run g1 - g4
  if declare -F "g$i" >/dev/null; then "g$i"; else echo "ERROR missing g$i"; FAIL=1; fi
done
exit ${FAIL:-0}
