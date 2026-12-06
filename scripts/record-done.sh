#!/usr/bin/env bash
umask 022
PART="/srv/streamhub/vod/.$2.part"
/usr/bin/ffmpeg -nostdin -v error -y -i "$1" -c copy -movflags +faststart -f mp4 "$PART" &&
  mv "$PART" "/srv/streamhub/vod/$2.mp4" && rm -f "$1"
