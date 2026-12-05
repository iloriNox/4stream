#!/usr/bin/env bash
set -euo pipefail
IN=${1:?"usage: vod-sample.sh <video.mp4>"}
VOD=/srv/streamhub/vod

ffmpeg -v error -y -i "$IN" -c:v libx264 -preset veryfast -c:a aac -b:a 128k \
  -movflags +faststart "$VOD/sample.mp4"

node "$(dirname "$0")/../server/vod.js" "$VOD/sample.mp4" vod-sample

chown -R streamhub: "$VOD" /srv/streamhub/hls
