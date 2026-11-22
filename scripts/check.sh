#!/usr/bin/env bash
# Chạy lại các mục "Đạt khi" từ G1 đến GN. Dùng: bash scripts/check.sh g4
# Mỗi thẻ thêm một hàm gN.
NGX=/usr/local/nginx/sbin/nginx
ok() { if eval "$2" >/dev/null 2>&1; then echo "ĐẠT  $1"; else echo "LỖI  $1"; FAIL=1; fi; }
g1() { ok "nginx có module RTMP" "$NGX -V 2>&1 | grep -q nginx-rtmp-module"
       ok "nghe cổng 1935"       "ss -ltn | grep -q ':1935 '"; }
g2() { ok "HLS VOD trả 200"      "curl -sfI localhost/hls/vod-sample/index.m3u8"; }
for i in $(seq 1 "${1#g}"); do "g$i"; done      # check.sh g4: chạy g1 đến g4
exit ${FAIL:-0}
