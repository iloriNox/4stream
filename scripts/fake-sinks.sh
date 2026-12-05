#!/usr/bin/env bash
set -u
DUR=${1:-15}
cd /tmp
[ -f sink.crt ] || openssl req -x509 -newkey rsa:2048 -nodes -subj /CN=localhost -days 30 \
  -keyout sink.key -out sink.crt 2>/dev/null
sink() { timeout $((DUR + 30)) ffmpeg -v error -y -listen 1 -i "rtmp://127.0.0.1:$1/$2" -c copy -t "$DUR" "sink-$3.flv"; }

rm -f sink-*.flv
socat openssl-listen:4443,reuseaddr,cert=sink.crt,key=sink.key,verify=0 tcp:127.0.0.1:1942 2>/dev/null &
TLS=$!
sink 1940 live2/yt-test youtube & A=$!
sink 1941 app/live_test twitch & B=$!
sink 1942 rtmp/FB-test facebook & C=$!
wait $A $B $C
kill $TLS 2>/dev/null
for f in sink-*.flv; do
  echo "$f $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f") s"
done
