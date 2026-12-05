#!/usr/bin/env bash
set -eu
umask 022
NAME=$1
[[ $NAME =~ ^[A-Za-z0-9_-]+$ ]] || exit 1
OUT=/srv/streamhub/hls/live/$NAME
SID=$(date +%s)

rm -rf "$OUT"
mkdir -p "$OUT"
exec /usr/bin/ffmpeg -v error -i "rtmp://127.0.0.1/live/$NAME" -c copy \
  -f hls -hls_time 2 -hls_list_size 6 -hls_flags delete_segments \
  -hls_segment_type fmp4 -hls_fmp4_init_filename "init-$SID.mp4" \
  -hls_segment_filename "$OUT/$SID-%d.m4s" "$OUT/index.m3u8" \
  2>> "/var/log/streamhub/live-$NAME.log"
