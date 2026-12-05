#!/usr/bin/env bash
set -euo pipefail
KEY=${1:?usage: fake-live.sh <stream key> [seconds]}
DUR=${2:-0}
LIMIT=()
[ "$DUR" -gt 0 ] && LIMIT=(-t "$DUR")

ffmpeg -nostdin -v warning -re -f lavfi -i testsrc=s=1280x720:r=30 -f lavfi -i sine=f=1000 "${LIMIT[@]}" \
  -c:v libx264 -preset veryfast -pix_fmt yuv420p -g 60 -c:a aac -b:a 128k \
  -f flv "rtmp://127.0.0.1/live/$KEY"
