#!/usr/bin/env bash
set -euo pipefail
IN=${1:?"usage: vod-sample.sh <video.mp4>"}
VOD=/srv/streamhub/vod
OUT=/srv/streamhub/hls/vod-sample

ffmpeg -v error -y -i "$IN" -c:v libx264 -preset veryfast -c:a aac -b:a 128k \
  -movflags +faststart "$VOD/sample.mp4"

rm -rf "$OUT" && mkdir -p "$OUT"
ffmpeg -v error -y -i "$VOD/sample.mp4" -c:v libx264 -preset veryfast \
  -vf scale=out_range=full -color_range pc \
  -force_key_frames "expr:gte(t,n_forced*4)" -c:a aac -b:a 128k \
  -f hls -hls_time 4 -hls_playlist_type vod \
  -hls_segment_type fmp4 -hls_fmp4_init_filename init.mp4 \
  -hls_segment_filename "$OUT/seg_%03d.m4s" "$OUT/index.m3u8"

chown -R streamhub: "$VOD" /srv/streamhub/hls
