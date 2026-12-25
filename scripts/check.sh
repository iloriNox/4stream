#!/usr/bin/env bash
NGX=/usr/local/nginx/sbin/nginx
cd "$(dirname "$0")/.."
DOMAIN="4stream.duckdns.org"
WEB="4stream-nt536.vercel.app"
ok() { if eval "$2" >/dev/null 2>&1; then echo "OK  $1"; else echo "ERROR  $1"; FAIL=1; fi; }
relays() { sudo -n node -e "const c = require('/etc/4stream/config.json').channels.find((x) => x.name === 'test');
  console.log((c?.restream || []).filter((d) => d.enabled && d.key).map((d) => d.name).join(', '))" 2>/dev/null ||
  echo "unknown platforms"; }
RELAYS=$(relays)
live_ok() { if [ -n "$RELAYS" ]; then echo "SKIP  $1: channel test restreams to $RELAYS"; else ok "$@"; fi; }

# Check task
g1() { ok "nginx - module RTMP" "$NGX -V 2>&1 | grep -q nginx-rtmp-module"
       ok "Listening 80"         "ss -ltn | grep -q ':80 '"
       ok "Listening 1935"       "ss -ltn | grep -q ':1935 '"
       ok "nginx is active" "systemctl is-active --quiet nginx"; }
g2() { ok "VOD file sample.mp4"   "test -s /srv/4stream/vod/sample.mp4"
       ok "VOD over RTMP"         "timeout 20 ffprobe -v error -show_entries format=duration -of csv=p=0 rtmp://127.0.0.1/vod/sample.mp4"
       ok "HLS playlist 200"      "curl -sfI http://localhost/hls/vod-sample/master.m3u8"
       ok "HLS fMP4 segments"     "ls /srv/4stream/hls/vod-sample/*/ | grep -q '00000.m4s'"
       ok "CORS header"           "curl -sI http://localhost/hls/vod-sample/master.m3u8 | grep -qi access-control-allow-origin"; }
rm_test()  { sudo -n rm -f /srv/4stream/{rec,vod}/test-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9].*; }
test_on()  { [ -n "$RELAYS" ] && return; rm_test; bash scripts/fake-live.sh "$(bash scripts/key.sh test)" 16 >/dev/null 2>&1 & sleep 12; }
level()    { curl -sf http://localhost/hls/test/$(curl -sf http://localhost/hls/test/master.m3u8 | grep -m1 m3u8); }
low_level() { curl -sf localhost/hls/test/$(curl -sf localhost/hls/test/master.m3u8 | grep m3u8 | tail -1); }
live_on()  { test_on; level | grep -q m4s; }
live_off() { wait; sleep 2; level | grep -q ENDLIST; }
seg144()   { curl -s localhost/hls/vod-sample/144p/index.m3u8 | grep -m2 m4s | tail -1; }
netsim()   { curl -s -o /dev/null -w '%{speed_download}' "localhost/hls/vod-sample/144p/$(seg144)?netsim=$1"; }
g3() { ok "Watch page 200"         "curl -sf http://localhost/watch.html | grep -q watch.js"
       ok "Player module 200"      "curl -sfI http://localhost/js/player.js"
       live_ok "Live HLS from RTMP"   "live_on"
       live_ok "ENDLIST when stopped" "live_off"; }
g4() { ok "RTMPS in FFmpeg"           "ffmpeg -hide_banner -protocols | grep -qw rtmps"
       ok "Test file ignored by git"  "git check-ignore -q conf/restream.local.conf"
       ok "No keys in nginx.conf"     "! grep -Eq 'live2/[A-Za-z0-9]|/rtmp/[A-Za-z0-9]|/app/live_' conf/nginx.conf"; }
g5() { ok "4stream is active"     "systemctl is-active --quiet 4stream"
       ok "/api/health 200"         "curl -sf localhost/api/health"
       ok "/api/stats JSON"         "curl -sf localhost/api/stats | grep -q streams"
       ok "/stat on localhost"      "curl -sf 127.0.0.1/stat | grep -q nginx_rtmp_version"
       ok "Config file mode 600"    "stat -c %a /etc/4stream/config.json | grep -qx 600"
       ok "Dashboard page 200"      "curl -sf localhost/dashboard.html | grep -q dashboard.js"
       ok "MP4 recording in vod"    "ls /srv/4stream/vod/*-*.mp4"; }
g6() { test_on
       ok "Wrong key rejected"         "! timeout 8 bash scripts/fake-live.sh wrong-key 3"
       live_ok "master.m3u8 has 3+ levels" "test \$(curl -s localhost/hls/test/master.m3u8 | grep -c STREAM-INF) -ge 3"
       live_ok "Session id in init name" "ls /srv/4stream/hls/test/*/ | grep -Eq '^init-[0-9a-f]{8}-'"
       live_ok "Key not shown in /stat" "! curl -s 127.0.0.1/stat | grep -q \$(bash scripts/key.sh test)"
       ok "netsim=500k about 62 KB/s"  "netsim 500k | awk '{ exit !(\$1 > 40000 && \$1 < 85000) }'"
       ok "Ladder goes up to 1440p"    "grep -q 'height: 1440' /opt/4stream/server/ladder.js"
       live_ok "Live segments are 1 second" "low_level | grep -q 'TARGETDURATION:1'"
       wait; }
cert_ok()  { echo | openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" 2>/dev/null |
             openssl x509 -noout -checkend 604800; }
g7() { [[ $DOMAIN == your-name.* ]] && { echo "SKIP g7: run scripts/set-domain.sh first"; return; }
       ok "HTTPS /api/health 200"  "curl -sf https://$DOMAIN/api/health"
       ok "Cert valid 7+ days"     "cert_ok"
       ok "API CORS for Vercel"    "curl -sI https://$DOMAIN/api/health | grep -qi access-control-allow-origin"
       ok "Vercel page 200"        "curl -sf -o /dev/null https://$WEB/"
       ok "CDN serves playlist"    "curl -sf https://$WEB/cdn/hls/vod-sample/master.m3u8 | grep -q STREAM-INF"
       ok "RTMP 1935 open"         "timeout 5 bash -c '</dev/tcp/$DOMAIN/1935'"
       ok "HTTP goes to HTTPS"     "curl -sI http://$DOMAIN/ | grep -qi 'location: https://'"
       ok "Vercel /admin to VM"    "curl -sI https://$WEB/admin | grep -qi 'location: https://$DOMAIN/admin/'"
       ok "Vercel 404 page"        "curl -s https://$WEB/nope | grep -q 'Page not found'"
       ok "Vercel /upload redirect" "curl -s https://$WEB/upload | grep -q library.html#uploads"; }
mpd()      { curl -s"$1" localhost/dash/test/manifest.mpd; }
dash_seg() { ls /srv/4stream/dash/test | grep -m1 chunk; }
SRT_LOG=/var/log/4stream/ffmpeg/srt-main.log
srt_busy() { tac $SRT_LOG | grep -m1 -E 'listen udp|Input #0' | grep -q 'Input #0'; }
srt_bad()  { n=$(grep -c BADSECRET $SRT_LOG); srt_send wrongpass123; sleep 1
             test "$(grep -c BADSECRET $SRT_LOG)" -gt "$n"; }
srt_send() { timeout 20 ffmpeg -nostdin -v error -re -f lavfi -i testsrc=s=640x360:r=30 -t 3 -c:v libx264 -f mpegts \
             "srt://127.0.0.1:9000?mode=caller&passphrase=$1&pbkeylen=16"; }
srt_port()  { curl -s localhost/api/stats | grep -o '"name":"test"[^}]*' | grep -o '"srtPort":[0-9]*' | cut -d: -f2; }
srt_watch() { timeout 15 ffprobe -v error -show_entries stream=codec_type -of csv=p=0 \
              "srt://127.0.0.1:$(srt_port)?mode=caller" | grep -q video; }
ws_code()   { curl -s -o /dev/null -w '%{http_code}' -m 5 -H 'Connection: Upgrade' -H 'Upgrade: websocket' \
              -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==' "localhost$1"; }
g8() { test_on
       ok "DASH player file 200"     "curl -sfI localhost/js/dash.js"
       live_ok "DASH manifest MIME"  "mpd I | grep -qi application/dash+xml"
       live_ok "DASH video and audio" "test \$(mpd | grep -c '<AdaptationSet') -eq 2"
       live_ok "DASH segment MIME"   "curl -sI localhost/dash/test/\$(dash_seg) | grep -qi video/iso.segment"
       live_ok "SRT watch relay"     "srt_watch"
       live_ok "SRT on the web page"  "node scripts/srt-check.mjs ws://localhost/api/srt?c=test"
       ok "SRT web needs a live (404)" "ws_code /api/srt?c=nope | grep -qx 404"
       wait
       ok "SRT on UDP 9000"          "ss -lun | grep -q ':9000 '"
       ok "SRT port per channel"     "test \$(ss -lun | grep -cE ':90[0-9][0-9] ') -ge 3"
       if srt_busy; then echo "SKIP SRT pass test: a sender is connected"; return; fi
       ok "SRT wrong pass rejected"  "srt_bad"; }
sse()      { curl -sN --max-time 2 -D - -o /dev/null "localhost/api/events?c=$1"; }
post()     { curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: text/plain' -d "$2" "localhost$1"; }
chat_429() { post /api/chat '{"c":"test","name":"check","text":"check"}' >/dev/null
             post /api/chat '{"c":"test","name":"check","text":"check"}' | grep -qx 429; }
ingest_bad() { curl -s -o /dev/null -w '%{http_code}' -X POST -H 'X-Stream-Key: wrong' -d x \
               'localhost/api/ingest?seq=0'; }
studio()   { curl -s -o /dev/null -w '%{http_code}' -H "X-Stream-Key: $1" localhost/api/studio/me; }
chat_name() { post /api/chat '{"c":"test","name":"Admin","text":"check"}'; }
guest()    { curl -s -H "X-Guest-Id: $GID" "${@:2}" "localhost/api/guest/$1"; }
guest_big() { GID=$(openssl rand -hex 16) guest upload -o /dev/null -w '%{http_code}' -m 5 -X POST \
              -H 'Content-Length: 4000000001'; }
guest_flow() { GID=$(openssl rand -hex 16)
  local id; id=$(guest 'upload?name=check-guest.mp4' -X POST --data-binary nope | cut -d'"' -f4)
  [ -n "$id" ] && guest me | grep -q '"count":1' && ! curl -s localhost/api/vod | grep -q '"guest":"' &&
  test "$(guest videos/delete -o /dev/null -w '%{http_code}' -X POST -d "{\"id\":\"$id\"}")" = 204; }
last_vod() { curl -s localhost/api/vod | grep -o '"id":"[^"]*"[^}]*"status":"ready"' | head -1 | cut -d'"' -f4; }
g9() { ok "VOD API JSON"            "curl -sf localhost/api/vod | head -c 1 | grep -q '\['"
       ok "SSE event-stream"        "sse main | grep -qi 'text/event-stream'"
       ok "SSE unknown channel 404" "sse nope | grep -q ' 404'"
       ok "Library page 200"        "curl -sf -o /dev/null localhost/library.html"
       ok "History page 200"        "curl -sf -o /dev/null localhost/history.html"
       ok "Broadcast page 200"      "curl -sf -o /dev/null localhost/broadcast.html"
       ok "QR library"              "test -s /opt/4stream/web/vendor/qrcode.js"
       ok "Latest VOD thumbnail"    "curl -sf -o /dev/null localhost/hls/vod-\$(last_vod)/thumb.jpg"
       ok "Chat one per second"     "chat_429"
       ok "Wrong ingest key 403"    "ingest_bad | grep -qx 403"
       ok "RTMP client file 200"    "curl -sfI localhost/js/rtmp.js"
       ok "RTMP over WebSocket"     "node scripts/rtmp-check.mjs ws://localhost/api/rtmp vod sample.mp4"
       ok "Studio page 200"         "curl -sf localhost/studio.html | grep -q studio.js"
       ok "Web files revalidate"    "curl -sI localhost/ | grep -qi '^cache-control: no-cache' &&
                                     curl -sI localhost/js/home.js | grep -qi '^cache-control: no-cache' &&
                                     curl -sI localhost/ | grep -qi '^content-security-policy'"
       ok "Library upload panel"    "curl -s localhost/library.html | grep -q upload-pick"
       ok "Upload page to Library"  "curl -sf localhost/upload.html | grep -q library.html#uploads"
       ok "Guest needs an id (400)" "curl -s -o /dev/null -w '%{http_code}' localhost/api/guest/me | grep -qx 400"
       ok "Guest file 4 GB max"     "guest_big | grep -qx 413"
       ok "Guest upload and delete" "guest_flow"
       ok "Studio wrong key 403"    "studio wrong | grep -qx 403"
       ok "Studio opens with key"   "studio \$(bash scripts/key.sh test) | grep -qx 200"
       ok "Chat name Admin refused" "chat_name | grep -qx 400"; }
admin_api() { curl -s -o /dev/null -w '%{http_code}' "localhost/api/admin/$1"; }
app_json()  { tail -n 1 /var/log/4stream/app.log | node -e 'JSON.parse(require("fs").readFileSync(0, "utf8"))'; }
recording() { ls /srv/4stream/rec | grep -q '^test-'; }
RTMP_LOG=/var/log/4stream/rtmp-access.log
burst()     { seq 400 | xargs -P 40 -I{} curl -so /dev/null -w '%{http_code}\n' localhost/api/health | grep -c 429; }
no_keys()   { git rev-parse --git-dir && ! git grep -qE '[0-9a-f]{24}' -- conf server web/js admin scripts; }
g10() { ok "Services start at boot"   "systemctl is-enabled --quiet nginx 4stream"
        ok "Admin page 200"           "curl -sf localhost/admin/ | grep -q admin.js"
        ok "Admin page not in frames" "curl -sI localhost/admin/ | grep -qi 'x-frame-options: deny'"
        ok "CSP on web pages"         "curl -sI localhost/watch.html | grep -qi 'content-security-policy: default'"
        ok "No inline scripts"        "! grep -l '<script>' web/*.html admin/*.html"
        ok "Admin API needs login"    "test \$(admin_api channels) = 401"
        ok "Admin password hashed"    "sudo -n grep -q scrypt /etc/4stream/config.json"
        ok "App log is JSON lines"    "app_json"
        ok "logrotate config valid"   "! sudo -n logrotate -d /etc/logrotate.d/4stream 2>&1 | grep -q ^error"
        test_on
        live_ok "Recording started by API" "recording"
        wait
        ok "RTMP log has no keys"     "grep -q PUBLISH $RTMP_LOG && ! grep -qE '[0-9a-f]{24}' $RTMP_LOG"
        ok "No stream keys in repo"   "no_keys"
        ok "README run steps"         "grep -q 'install.sh' README.md"
        ok "Clean URLs"               "curl -sf -o /dev/null localhost/library"
        ok "404 page"                 "curl -s localhost/nope | grep -q 'Page not found'"
        ok "/admin goes to /admin/"   "curl -sI localhost/admin | grep -qi 'location: .*/admin/'"
        ok "API limit per IP (429)"   "test \$(burst) -gt 0"; }
# g2() add in G2, g3() in G3, ...

# ---- Check g1 - gN  ----
[[ ${1:-} =~ ^g[0-9]+$ ]] || { echo "usage: bash scripts/check.sh gN"; exit 2; }
for i in $(seq 1 "${1#g}"); do                  # Ex: check.sh g4: run g1 - g4
  if declare -F "g$i" >/dev/null; then "g$i"; else echo "ERROR missing g$i"; FAIL=1; fi
done
[ "${1#g}" -ge 3 ] && { sleep 2; rm_test; }
exit ${FAIL:-0}
