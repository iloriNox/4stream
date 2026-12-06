#!/usr/bin/env bash
set -euo pipefail
IN=${1:?"usage: vod-sample.sh <video.mp4>"}
TMP=/srv/4stream/uploads/sample.mp4

ffmpeg -v error -y -i "$IN" -c:v libx264 -preset veryfast -c:a aac -b:a 128k \
  -movflags +faststart "$TMP"

node "$(dirname "$0")/../server/vod.js" "$TMP" vod-sample

chown -R fourstream: "$TMP" /srv/4stream/hls
mv "$TMP" /srv/4stream/vod/sample.mp4
