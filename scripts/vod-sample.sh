#!/usr/bin/env bash
set -euo pipefail
IN=${1:?"usage: vod-sample.sh <video.mp4>"}
TMP=/srv/streamhub/uploads/sample.mp4

ffmpeg -v error -y -i "$IN" -c:v libx264 -preset veryfast -c:a aac -b:a 128k \
  -movflags +faststart "$TMP"

node "$(dirname "$0")/../server/vod.js" "$TMP" vod-sample

chown -R streamhub: "$TMP" /srv/streamhub/hls
mv "$TMP" /srv/streamhub/vod/sample.mp4
