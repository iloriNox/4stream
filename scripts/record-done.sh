#!/usr/bin/env bash
umask 022
exec /usr/bin/ffmpeg -nostdin -v error -y -i "$1" -c copy -movflags +faststart "/srv/streamhub/vod/$2.mp4"
