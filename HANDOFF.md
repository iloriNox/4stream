# Nhật ký bàn giao

Xong một thẻ: chạy `bash scripts/check.sh gN`, ghi một mục theo mẫu dưới đây, gắn tag `gN-xong`, push.

Người nhận: `git pull --tags` → `sudo bash scripts/install.sh` → `bash scripts/check.sh gN` (phải toàn ĐẠT) → làm tiếp.

<!-- Mẫu một mục
## GN · <tên thẻ> · <người làm> · <ngày>
Đã làm:
check.sh gN: x/y ĐẠT
Minh chứng: evidence/gN/
Còn tồn:
Lưu ý:
Việc tiếp: G(N+1).
-->

## G0 · Chuẩn bị · iloriNox · 2026-11-23
Đã làm: tạo repo streamhub (public), khung thư mục theo Phần 4, .gitignore, HANDOFF.md, scripts/check.sh.
check.sh: G0 không có kiểm tra trên VM.
Minh chứng: Captures/G0 (6 ảnh, ngoài repo)
Còn tồn:
Lưu ý: khóa thật không commit (config.json đã nằm trong .gitignore).
Việc tiếp: G1.

## G1 · Dựng nginx + nginx-rtmp-module · iloriNox · 2026-12-06
Đã làm: conf/nginx.conf, conf/nginx.service, scripts/install.sh (biên dịch nginx 1.30.8 + nginx-rtmp-module, tạo user streamhub và thư mục dữ liệu), web/index.html, check.sh có g1.
check.sh g1: 4/4 OK (cả sau khi reboot).
Minh chứng: Captures/G1 (11 hình).
Còn tồn: không.
Lưu ý: chỉ sửa file trong repo rồi chạy sudo bash scripts/install.sh.
Việc tiếp: G2.

## G2 · VOD qua RTMP và HLS · iloriNox · 2026-12-06
Đã làm: scripts/vod-sample.sh (MP4 faststart + HLS fMP4 4 giây), application vod (deny publish), location /hls/ có CORS, check.sh có g2.
check.sh g2: 9/9 OK.
Minh chứng: Captures/G2 (12 hình): VLC rtmp://…/vod/sample.mp4 tua được, VLC HLS, publish vào vod bị từ chối.
Còn tồn: không.
Lưu ý: HLS dùng fMP4 (.m4s + init.mp4) cho player tự viết bằng MSE. Video mẫu không vào repo: sudo bash scripts/vod-sample.sh ~/input.mp4.
Việc tiếp: G3.

## G3 · Live: OBS → RTMP → HLS + player tự viết · iloriNox · 2026-12-06
Đã làm: application live (idle_streams off, exec_push live-hls.sh, exec_kill_signal term); scripts/live-hls.sh (FFmpeg -c copy ra HLS fMP4 2 giây, tên segment có mã phiên); scripts/fake-live.sh; player MSE tự viết web/js/hls.js + web/js/player.js; web/watch.html + web/js/watch.js (?c= kênh live, ?v= VOD, &t= mở tại giây thứ t); web/clock.html (đo độ trễ); web/config.js; web/css/app.css; trang chủ tạm; install.sh cài live-hls.sh vào /opt/streamhub/bin và dùng restart; check.sh có g3.
check.sh g3: 14/14 OK (chạy 3 lần liên tiếp đều OK).
Minh chứng: Captures/G3 (22 hình): code, OBS phát kênh main, trang xem live, độ trễ khoảng 7–9 giây (đồng hồ trong OBS so với đồng hồ máy), VOD mở tại 0:45, kênh test dừng phát thì trang báo offline.
Còn tồn: Larix trên điện thoại (kênh phone) do bạn làm: Server rtmp://192.168.1.108/live, Stream key phone, xem tại watch.html?c=phone.
Lưu ý:
- systemctl reload để lại worker nginx cũ khi còn kết nối RTMP (OBS), làm exec_push lúc được lúc không. install.sh đổi sang restart.
- idle_streams off: nguồn phát dừng thì nginx ngắt người xem RTMP, FFmpeg nhận EOF và ghi #EXT-X-ENDLIST. Trước đó có lúc FFmpeg treo và không có ENDLIST.
- vod-sample.sh: HLS VOD xuất full range (scale=out_range=full) vì bản encode lại có điểm ảnh Y < 16, Chrome trên máy này vẽ thành chấm trắng.
- OBS dùng profile và scene collection riêng tên StreamHub: keyframe 2 giây (khớp hls_time 2), CBR 2500 kbps, tắt hardware decode cho nguồn video.
- Chữ trên web dùng tiếng Anh theo quy tắc không có tiếng Việt trong code.
Việc tiếp: G4.

## G4 · Phát lại lên YouTube, Facebook, Twitch · iloriNox · 2026-12-06
Đã làm: application live có `include restream*.local.conf` (file khóa thật nằm ngoài git); install.sh xóa *.local.conf cũ trong /usr/local/nginx/conf trước khi chép; scripts/fake-sinks.sh dựng 3 đầu nhận giả trên máy (YouTube 1940, Twitch 1941, Facebook RTMPS 4443 qua socat); check.sh có g4.
check.sh g4: 17/17 OK.
Minh chứng: Captures/G4 (11 hình): FFmpeg có rtmps, .gitignore bỏ qua file khóa, file thử nạp vào nginx, 3 đầu nhận đều nhận khoảng 15 giây, CPU tiến trình relay -c copy khoảng 1–2%, xóa file thử xong nginx không còn đích đẩy.
Còn tồn:
- Khóa thật YouTube, Facebook, Twitch (bước 2, 4, 5 trong hướng dẫn) do bạn làm: tạo conf/restream.local.conf trên VM theo mẫu dưới rồi chạy sudo bash scripts/install.sh. Khi thử lên nền tảng thật dùng fake-live.sh (testsrc), không dùng trailer Aladdin vì bản quyền.
  push rtmp://a.rtmp.youtube.com/live2/<khóa YouTube>;
  push rtmp://live.twitch.tv/app/<khóa Twitch>;
  exec /usr/bin/ffmpeg -v error -i rtmp://127.0.0.1/live/$name -c copy -f flv rtmps://live-api-s.facebook.com:443/rtmp/<khóa Facebook>;
- Chuyển phần restream sang Node (server/restream.js, khóa trong /etc/streamhub/config.json quyền 600) sau G5.
Lưu ý:
- nginx-rtmp không push được RTMPS nên Facebook đi qua exec FFmpeg -c copy.
- FFmpeg không có chế độ nghe RTMPS, đầu nhận giả dùng socat openssl-listen làm lớp TLS phía trước.
- File thử dùng đúng dạng đường dẫn khóa (live2/, app/live_, rtmp/) để check.sh g4 bắt được nếu ai lỡ ghi khóa vào nginx.conf.
Việc tiếp: G5.

## G5 · Thống kê và ghi hình · iloriNox · 2026-12-06
Đã làm:
- Ghi hình: application live có record all, record_unique on; exec_record_done gọi scripts/record-done.sh (FFmpeg -c copy FLV sang MP4 +faststart vào /srv/streamhub/vod, umask 022 để file không bị ghi bởi người khác).
- nginx: /stat và /control/ chỉ cho 127.0.0.1; /api/ chuyển vào Node ở 127.0.0.1:8090 (tắt buffering cho SSE về sau).
- Server Node 24 không framework: server/main.js (bảng định tuyến /api/health, /api/stats, POST /api/beacon), server/stats.js (đọc XML /stat bằng regex, CPU/RAM/mạng/đĩa từ /proc và statfs mỗi 2 giây, đếm người xem bằng beacon trong 20 giây), server/restream.js (G4 bước 7).
- conf/streamhub.service (user streamhub, Restart=always, ProtectSystem=full), conf/config.example.json; install.sh cài Node 24, tạo /etc/streamhub/config.json quyền 600 nếu chưa có, chép server/, bật dịch vụ streamhub.
- Web: watch.js gửi beacon 10 giây một lần khi đang phát, hiện băng thông, buffer, frame rơi, số lần giật; web/dashboard.html + js/dashboard.js cập nhật 2 giây một lần.
- check.sh có g5; live_on xóa bản ghi check-* cũ để thư viện không đầy bản ghi thử.
check.sh g5: 24/24 OK.
Minh chứng: Captures/G5 (24 hình): code, cài Node + dịch vụ, /stat trên VM được còn từ máy tính bị 403, /api/stats khi OBS phát (bwIn khoảng 2,9 Mbps), dashboard có 2 người xem từ 2 cửa sổ, tắt OBS có main-<số>.mp4 (548 giây), VLC mở bản ghi qua RTMP và tua tới 5:07, restream qua Node tới 3 đầu nhận giả, log relay đã che khóa.
Còn tồn:
- Khóa thật YouTube, Facebook, Twitch do bạn điền: sudo nano /etc/streamhub/config.json, đổi "key" và "enabled": true, sau 5 giây Node tự bật relay (không cần restart). Khi thử dùng fake-live.sh, không dùng trailer vì bản quyền.
- Restream giờ do Node quản lý; dòng include restream*.local.conf trong nginx.conf giữ lại chỉ để thử nhanh.
Lưu ý:
- Restream đọc /stat 5 giây một lần: kênh xuất hiện thì bật relay, kênh tắt thì dừng; relay chết bất thường thì chạy lại sau 2, 4, 8... giây, tối đa 30 giây. Mỗi điểm đến có trường "channel" (mặc định main) để hai kênh không cùng đẩy vào một khóa.
- Người xem chỉ được đếm khi video đang chạy; Chrome tự dừng video tắt tiếng khi cửa sổ bị che, nên lúc demo để các tab xem hiện trên màn hình.
- Số "độ trễ" chính xác sẽ làm ở G6a bằng EXT-X-PROGRAM-DATE-TIME (FFmpeg do Node chạy).
- Sau install.sh, /api/ có thể trả 502 khoảng 1 giây trong lúc Node khởi động lại.
Việc tiếp: G6a.

## G6 · Nhiều mức chất lượng (G6a) và tự đổi mức theo mạng (G6b) · iloriNox · 2026-12-06
Đã làm (G6a):
- nginx: application live bỏ exec_push của G3, thêm idle_streams off, drop_idle_publisher 15s, on_publish và on_publish_done gọi thẳng Node ở 127.0.0.1:8090. Xoá scripts/live-hls.sh.
- server/config.js: đọc, ghi /etc/streamhub/config.json (ghi file tạm rồi đổi tên); install.sh chạy nó để tự sinh khóa ngẫu nhiên 24 ký tự hex cho kênh nào còn trống. scripts/key.sh <kênh> in khóa của kênh trên máy đang đứng.
- server/live.js: khóa đúng trả 302 với Location là tên kênh (khóa không lộ ở /stat và URL xem), khóa sai hoặc kênh đang có người phát trả 403. Có luồng thì Node chạy FFmpeg thang mức (server/ladder.js), mỗi lần phát có mã phiên 8 ký tự trong tên init và segment. FFmpeg chết bất thường thì chạy lại sau 2 giây; tắt phát thì dừng FFmpeg, 60 giây sau xoá thư mục HLS của kênh.
- server/ladder.js: 720p, 480p, 360p, 240p, 144p, fMP4, keyframe mỗi 2 giây (VOD 4 giây), -bf 0, maxrate và bufsize theo từng mức, EXT-X-PROGRAM-DATE-TIME cho live. Thang lấy từ mục "ladder" trong config.json nếu có.
- server/vod.js và vod-sample.sh: VOD mẫu cũng có 5 mức ở /hls/vod-sample/master.m3u8.
- Player: đọc master.m3u8, menu Auto/720p/…/144p, chọn tay thì xoá đệm phía trước và đổi ngay; độ trễ live tính từ PROGRAM-DATE-TIME, có bù lệch đồng hồ máy xem theo header Date (nginx expose header Date).
- main.js: hook nằm trong try/catch, lỗi đọc config trả 500 chứ không treo nginx.
Đã làm (G6b):
- web/js/abr.js: hai EWMA (3 giây, 9 giây), ước lượng = min; chọn mức cao nhất có BANDWIDTH ≤ 0,8 × ước lượng; giảm ngay, đệm dưới 2 giây xuống thấp nhất; tăng mỗi lần một bậc, chỉ khi đệm ≥ 4 giây, đã qua 10 giây từ lần giảm và đã đo được ít nhất một segment ở mức hiện tại. (Đã đổi ngày 2026-12-17: lên thẳng mức vừa với mạng, xem mục "Menu chất lượng, ABR nhảy thẳng mức, thang cho video dọc".)
- Bỏ segment giữa chừng: player đọc segment theo từng phần, nếu thời gian còn lại dự tính lớn hơn đệm trừ 1 giây thì huỷ, đặt lại ước lượng bằng tốc độ vừa đo và xuống mức vừa sức.
- Trang xem: bảng số liệu (độ phân giải, mức, ước lượng, mẫu gần nhất, đệm, độ trễ, frame rơi, số lần giật), đồ thị canvas tự viết (bitrate thang log và đệm tách hai khung, rê chuột xem số), nhật ký chuyển mức kèm lý do, nút Download CSV, nút Network: Off / 400 kbps / 1.5 Mbps / 3 Mbps.
- Giả lập mạng: request có ?netsim= được nginx chuyển cho server/netsim.js, Node gửi file theo nhịp 100 ms (chờ 100 ms trước byte đầu).
- check.sh g6 thêm dòng netsim (đo trên segment VOD 144p, phải nằm trong 30 000–70 000 B/s).
check.sh g6: 28/28 OK.
Minh chứng: Captures/G6 (48 hình + 46_abr_netsim_400k_log.csv): 1–27 là G6a (code, install, khóa đã sinh, hook 403/302, khóa sai bị từ chối, /stat chỉ có tên kênh, master.m3u8 5 mức, tên file có mã phiên, CPU FFmpeg khoảng 118%, trang xem Auto 720p → 144p (256x144, mờ) → 720p, VOD đổi 480p); 28–48 là G6b (code, tốc độ netsim đo bằng curl, đồ thị lúc bình thường, bật 400 kbps thì 1 giây sau tụt 720p → 144p, 0 lần giật, tắt thì leo 240p, 360p, 480p, 720p trong khoảng 8 giây, nhật ký lý do, bảng CSV cho báo cáo).
Còn tồn:
- Đổi thang và codec trong trang quản trị (Bước 8 G6a): làm ở G10 cùng trang admin. Hiện sửa tay mục "ladder" trong config.json rồi phát lại là thang đổi.
- Thử trên điện thoại Android bằng nút Network (Bước 6 G6b) do bạn làm khi cầm máy: mở http://<IP VM>/watch.html?c=main, bấm 400 kbps, chờ 20 giây, bấm Off.
- Máy khác (VM Azure ở G7, máy bạn cùng nhóm): chạy install.sh là có khóa riêng, xem bằng bash scripts/key.sh main rồi dán vào OBS. Khóa không nằm trong repo.
Lưu ý:
- Không dùng limit_rate của nginx cho netsim: limit_rate cho mỗi request gửi ngay 1 giây dữ liệu đầu, segment nhỏ (144p khoảng 66 KB) tải xong trong 0,3 giây, đo ra gần 2 Mbps dù đặt 400 kbps, ABR sẽ nhảy mức liên tục.
- Trọng số mẫu là max(thời gian tải, độ dài segment): trên LAN mẫu đo tới vài trăm Mbps, nếu chỉ lấy độ dài segment thì khi mạng tụt EWMA cần khoảng 30 giây mới xuống, trong lúc đó segment 720p tải không kịp và bị giật.
- Kênh dùng cho check.sh là test (fake-live.sh 16 giây); OBS trên máy này đã đổi sang khóa thật của kênh main.
- Chụp trình duyệt: Chrome chạy --disable-gpu (để PrintWindow chụp được) thu nhỏ video 720p sẽ có chấm trắng ở vùng tối; chụp G6 dùng Chrome bật GPU và chụp màn hình, người xem bình thường không bị.
Việc tiếp: G7.

## G7 · HTTPS, web và CDN trên Vercel (phần code) · iloriNox · 2026-12-06
Đã làm:
- conf/locations.conf: các location (web, /hls/, /stat, /control/, /api/) tách khỏi nginx.conf để cổng 80 và 443 dùng chung. nginx.conf chỉ còn server cổng 80 và include https.d/*.conf.
- Header cache cho CDN: playlist .m3u8 "public, max-age=1"; segment .m4s, .mp4 "public, max-age=86400, immutable" (tên segment có mã phiên nên không bao giờ trùng). Mỗi location con lặp lại CORS và giữ dòng netsim của G6b.
- conf/https.template thay cho https.conf ghi cứng tên miền: install.sh tìm mọi /etc/letsencrypt/live/*/fullchain.pem và sinh https.d/<tên miền>.conf (443 ssl, http2, TLS 1.2 và 1.3). Máy chưa có chứng chỉ thì https.d trống, chạy HTTP như cũ.
- scripts/https.sh <tên miền> <email>: cài certbot, xin chứng chỉ Let's Encrypt kiểu webroot, gắn deploy-hook reload nginx (tự gia hạn), rồi chạy install.sh để bật cổng 443.
- scripts/set-domain.sh <tên>.duckdns.org <dự-án>.vercel.app: thay tên miền mẫu trong web/config.js, web/vercel.json và scripts/check.sh bằng một lệnh.
- web/config.js: ORIGIN (máy chủ thật) và MEDIA (/cdn khi chạy trên Vercel, còn lại bằng ORIGIN), SERVER_HOURS. web/vercel.json: cleanUrls, chuyển /cdn/hls và /cdn/dash về máy chủ DuckDNS.
- server/main.js: CORS cho các route /api công khai (không có ở /api/admin/), OPTIONS trả 204, HEAD dùng như GET.
- web/js/health.js: trước khi chạy, trang gọi /api/health (chờ tối đa 3 giây). Máy chủ tắt thì hiện băng "The server is resting to save cost. Hours: …", 30 giây thử lại một lần, có lại thì tự tải lại trang. Trang xem và dashboard đều dùng.
- watch.js: trên Vercel tải video qua /cdn trước, lỗi thì tải thẳng từ máy chủ. Bật Network (netsim) thì luôn tải thẳng máy chủ và khởi động lại player, vì CDN sẽ đệm và làm sai tốc độ giả lập.
- check.sh g7: HTTPS /api/health, chứng chỉ còn hạn trên 7 ngày, CORS, trang Vercel 200, playlist qua /cdn, cổng 1935 mở. Tên miền còn là mẫu thì in SKIP.
Đã thử trên VM phát triển: tạo chứng chỉ tự ký 1 ngày cho streamhub-dev.test, install.sh sinh https.d/streamhub-dev.test.conf, nginx nghe 443, curl --resolve ra HTTP/2 200 kèm cache-control, CORS và /api/health {"ok":true}. Thử xong đã xoá chứng chỉ và chạy lại install.sh, VM phát triển về chỉ HTTP. Tắt Node thì trang xem hiện băng tạm nghỉ, bật lại thì trang tự tải lại và phát tiếp.
check.sh g6: 28/28 OK. check.sh g7: SKIP (chờ tên miền thật).
Minh chứng: Captures/G7 (15 hình): 1–7 code, 8–11 thử HTTPS bằng chứng chỉ tự ký, header cache và CORS, preflight OPTIONS 204, 12–13 băng máy chủ tạm nghỉ và tự tải lại, 14 xoá chứng chỉ thử, 15 check.sh g7.
Việc bạn cần làm (chưa gắn tag g7-xong, làm theo G7 Bước 1 đến 13 trong hướng dẫn):
1. Azure Portal: tạo VM Ubuntu Server 24.04, B4ms nếu chạy 5 mức (B2ms chỉ đủ 3 mức), user azureuser, SSH key, auto-shutdown 23:00 (UTC+7). Mở inbound 22, 80, 443, 1935/TCP và 9000/UDP (SRT ở G8). Public IP phải là Static.
2. Trên VM Azure: git clone https://github.com/iloriNox/streamhub.git ~/streamhub && cd ~/streamhub && sudo bash scripts/install.sh. Không cần sudoedit config.json: install.sh tự sinh khóa riêng cho máy này. Xem khóa bằng bash scripts/key.sh main rồi dán vào OBS (Server rtmp://<IP>/live).
3. DuckDNS: tạo <tên>.duckdns.org, điền Public IP của VM, nslookup ra đúng IP.
4. Trên VM Azure: sudo bash scripts/https.sh <tên>.duckdns.org <email của bạn>, rồi sudo certbot renew --dry-run.
5. Trên VM phát triển: bash scripts/set-domain.sh <tên>.duckdns.org <dự-án>.vercel.app, commit, push. <dự-án> phải đúng tên project sẽ đặt trên Vercel.
6. Vercel: Add New → Project → import iloriNox/streamhub → Framework Preset Other, Root Directory web, không có Build Command → Deploy.
7. Trên VM Azure: git pull && sudo bash scripts/install.sh, rồi bash scripts/check.sh g7. Hết ERROR thì git tag g7-xong && git push origin --tags.
8. Minh chứng CDN (Đạt khi): chạy hai lần curl -sI https://<dự-án>.vercel.app/cdn/hls/main/720p/<segment>.m4s | grep -i x-vercel-cache (MISS rồi HIT); grep -c '/hls/main/720p/seg-' /usr/local/nginx/logs/access.log trước và sau khi 5 thiết bị cùng xem. Điện thoại 4G mở https://<dự-án>.vercel.app/watch?c=main. Stop VM thì trang hiện băng, Start lại thì trang tự vào.
Lưu ý:
- Vercel chỉ phục vụ trang và làm CDN cho segment. OBS (RTMP 1935) và SRT không đi qua Vercel, phải phát thẳng vào <tên>.duckdns.org.
- Không sửa tay trên VM Azure: sửa trong repo ở VM phát triển, push, rồi git pull && sudo bash scripts/install.sh.
- VM phát triển hiện không có /etc/letsencrypt (chứng chỉ thử đã xoá).
Việc tiếp: G8.

## G8 · MPEG-DASH và SRT · iloriNox · 2026-12-06
Đã làm:
- conf/media-types.conf (mpd là application/dash+xml, m4s là video/iso.segment), nginx.conf include ngay dưới mime.types. locations.conf có /dash/ giống /hls/: manifest cache 1 giây, segment cache 1 ngày immutable, CORS, expose header Date, dòng netsim.
- DASH là output thứ hai của chính FFmpeg thang mức (ladder.js dashArgs, live.js nối vào cùng lệnh): -c copy -f dash, segment 2 giây, cửa sổ 10 segment, tên init-<phiên>-<id>.m4s và chunk-<phiên>-<id>-<số>.m4s. Vì chung tiến trình nên chung mã phiên, chung vòng đời (chạy lại khi lỗi, dừng khi tắt phát, 60 giây sau xoá thư mục) và gần như không tốn thêm CPU (FFmpeg vẫn khoảng 110%).
- web/js/dash.js: đọc MPD bằng DOMParser, mỗi AdaptationSet thành một track; SegmentTemplate và SegmentTimeline (t, d, r) cho ra danh sách segment có url, sn, start, duration, pdt (tính từ availabilityStartTime). hls.js trả cùng dạng, một track.
- player.js: nhiều track, mỗi track một SourceBuffer và nextSn riêng; mỗi vòng chọn track có đệm ngắn nhất mà đã có segment kế tiếp để tải. Đệm và độ trễ đo trên video.buffered (phần giao của các track). Nội dung bắt đầu bằng #EXTM3U thì đọc HLS, còn lại đọc MPD. HLS vẫn chạy như G6 (một track, đổi mức, ABR, bỏ segment giữa chừng).
- watch.js: ?p=dash cho kênh live, trạng thái "Live (DASH)" hoặc "Live (HLS)", nút Switch to DASH / Switch to HLS. Trình duyệt không có MediaSource (iPhone) ở chế độ DASH thì báo chỉ phát được HLS, nút chuyển vẫn bấm được.
- SRT: server/srt.js giữ một FFmpeg listener ở UDP 9000 (AES-128 pbkeylen 16, latency 200 ms), nhận luồng rồi đẩy vào rtmp://127.0.0.1/live/<khóa kênh đích>, nên hook, thang mức, DASH, ghi hình, restream chạy y như phát RTMP. Phiên kết thúc thì 1 giây sau listener chạy lại. Log /var/log/streamhub/ffmpeg/srt.log ghi mỗi phiên (luồng vào, codec) và thay passphrase, khóa bằng ***.
- config.js: install.sh tự sinh passphrase SRT 16 ký tự nếu trống, giống khóa kênh. bash scripts/key.sh srt in passphrase của máy đang đứng.
- check.sh g8: dash.js 200, MIME của manifest và segment, manifest có 2 AdaptationSet, SRT nghe UDP 9000, sai passphrase bị từ chối (đếm dòng BADSECRET trong log listener; đang có người phát SRT thì in SKIP vì listener chỉ nhận một phiên).
Đã thử:
- Trang DASH trên Chrome: Live (DASH) 1280x720, 0 lần giật. DevTools Network: manifest.mpd mỗi 2 giây, chunk hình (-0-, khoảng 620 KB) và chunk tiếng (-1-, khoảng 33 KB) tải xen nhau. Tắt luồng thì manifest thành static, trang báo offline.
- DASH (trái) cạnh HLS (phải) cùng một luồng: đồng hồ trên hình của bên DASH đi trước HLS 1,0 đến 1,7 giây (DASH chỉ đóng gói lại, không chuyển mã).
- OBS phát srt://192.168.1.108:9000?mode=caller&latency=200000&passphrase=…&pbkeylen=16, Stream Key để trống: kênh main lên sóng, người phát trên /stat là 127.0.0.1 với Lavf (cổng SRT). Dừng rồi phát lại: vào được ngay. install.sh khởi động lại dịch vụ thì OBS tự nối lại. Sai passphrase: listener báo BADSECRET, Incorrect passphrase, vẫn chạy tiếp.
- netsim dùng được cho /dash/ (49 KB/s ở mức 400k).
check.sh g8: tất cả OK (g7 SKIP chờ tên miền).
Minh chứng: Captures/G8 (23 hình): 1–11 code; 12 install và listener UDP 9000; 13 file DASH cùng mã phiên với HLS; 14 header MIME, cache, CORS; 15 manifest 2 track với mốc thời gian riêng; 16 trang DASH; 17 DASH cạnh HLS (so đồng hồ); 18 DevTools Network; 19 OBS đang phát qua SRT; 20 người phát là cổng SRT; 21 phát lại và log không lộ bí mật; 22 sai passphrase; 23 check.sh g8.
Khác hướng dẫn (sẽ sửa vào PDF):
- Hình và tiếng trong MPD do FFmpeg tạo không cùng số thứ tự: segment tiếng dài 2,005 giây (94 khung AAC), hình 2,000 giây, hình bắt đầu ở keyframe đầu tiên (sau 1,2 đến 1,8 giây). Hình 15: hình bắt đầu từ segment 37 thì tiếng đã ở 38. Vì vậy player tải từng track theo mốc thời gian riêng, không tải "cùng $Number$ cho cả hai track".
- DASH không chạy FFmpeg riêng mà là output thứ hai của FFmpeg thang mức.
- Listener SRT của FFmpeg chỉ nhận một người phát mỗi lúc (nhận kết nối xong thì đóng socket nghe); người thứ hai phải đợi phiên đầu kết thúc.
Lưu ý:
- Độ trễ trên bảng số liệu tính từ lúc FFmpeg bắt đầu đóng gói (PROGRAM-DATE-TIME, availabilityStartTime). FFmpeg mất khoảng 3 giây dò luồng RTMP trước đó nên số trên bảng thấp hơn thực tế. Đo bằng đồng hồ trên hình (OBS và Chrome cùng một máy): qua SRT, DASH 8,4 giây và HLS 10,0 giây, bảng ghi 5,8 và 7,4 giây; qua RTMP bảng thấp hơn khoảng 4 giây. Báo cáo nên lấy số đo bằng đồng hồ trên hình.
- DASH là bản sao luồng của bộ phát nên chất lượng theo bộ phát. Trên máy này Chrome hiện chấm trắng hoặc đen ở vùng tối khi luồng có dải màu Partial (HLS không bị vì thang mức đổi sang full range). Profile StreamHub của OBS đã đặt Settings → Advanced → Color Range: Full nên hết chấm; ai dùng OBS khác cũng nên đặt như vậy. Larix phát Partial thì chế độ DASH có thể còn chấm.
- Passphrase SRT nằm trong /etc/streamhub/config.json (mode 600) của từng máy, xem bằng bash scripts/key.sh srt, không ghi vào repo, gửi riêng cho người cầm Larix. Đổi kênh đích hoặc latency: sửa mục "srt" trong config.json rồi sudo systemctl restart streamhub (trang quản trị làm ở G10).
- Việc bạn làm khi cầm điện thoại: Larix → Settings → Connections → New connection: srt://<IP hoặc tên miền>:9000, SRT mode Caller, Latency 200 (ms), passphrase như trên, pbkeylen 16; bỏ chọn kết nối RTMP cũ. QR Larix Grove làm ở G9. VM Azure phải mở 9000/UDP (G7 bước 1).
Việc tiếp: G9.

## G9 · Tính năng cộng điểm và giao diện hoàn thiện · iloriNox · 2026-12-06
Đã làm (5 tính năng 9.1 đến 9.5 và 9.7; 9.6 để cuối):
- 9.1 Lịch sử xem, xem tiếp: web/js/history.js lưu { id, title, pos, dur, at } vào localStorage `sh-history` (tối đa 50 mục, bọc try/catch cho chế độ ẩn danh), lưu mỗi 5 giây khi đang xem và lúc đóng tab (pagehide). Mở lại VOD đã xem quá 10 giây thì hiện hộp "Resume from 1:30?" (Resume / Start over). Trang history.html: ảnh, tên, thanh tiến độ, xoá từng mục, "Clear history" có hộp hỏi lại. Trang chủ có hàng "Continue watching".
- 9.2 Thư viện: server/vod.js theo dõi /srv/streamhub/vod bằng fs.watch, đợi kích thước đứng yên 3 giây, hàng đợi xử lý từng file với nice 10: thang VOD 5 mức (segment 4 giây) ra hls/vod-<id>/, ảnh thumb.jpg ở giây 5 (rỗng thì lấy giây 0), độ dài bằng ffprobe, index.json ghi file tạm rồi đổi tên, GET /api/vod. File đã có HLS hoàn chỉnh (ENDLIST) thì không chuyển mã lại; xoá file .mp4 thì mục và thư mục HLS cũng bị xoá. Bản ghi live có tiêu đề "Live on <kênh>", web ghép thêm giờ theo máy người xem ("Live on main · 6 Dec, 06:04"). library.html: lọc All / Live recordings / Uploads, ô tìm kiếm, đếm số video đang xử lý.
- 9.3 Chat và đếm người xem qua SSE: server/events.js. GET /api/events?c=<kênh> trả text/event-stream, retry 3000, ping 15 giây, X-Accel-Buffering no; mở ra là nhận ngay trạng thái kênh, 50 tin gần nhất và số người xem. POST /api/chat: tin 1 đến 200 ký tự, tên tối đa 24, mỗi IP 1 tin/giây (429), kênh lạ 404. Sự kiện `state` báo kênh lên/xuống: live.js báo live khi playlist đầu tiên có từ 3 segment, báo tắt khi dừng. Trang xem tự phát khi OBS bật mà không phải tải lại; vẫn giữ thử lại mỗi 15 giây làm dự phòng.
- 9.4 Chia sẻ bằng QR: web/vendor/qrcode.js (qrcode-generator, MIT). Nút Share trên trang xem: QR link trang, nút Copy, chia sẻ của hệ điều hành (nếu có), link RTMP mở bằng VLC. Trang Go live có QR Larix (larix://set/v1, mọi giá trị qua encodeURIComponent, RTMP 720p 30 fps keyframe 2 giây). QR Larix có thêm kết nối SRT (passphrase) để ở trang quản trị G10.
- 9.5 Phát live từ trình duyệt: web/broadcast.html + js/broadcast.js. Chọn camera trước, camera sau hoặc màn hình; MediaRecorder (webm vp8/opus, rồi webm, rồi mp4) cắt 1 giây một đoạn, gửi tuần tự POST /api/ingest/<khóa>?seq=n, lỗi mạng thì thử lại. server/ingest.js: khóa sai 403, seq 0 mở phiên mới, sắp lại theo seq rồi ghi vào stdin FFmpeg → libx264 + AAC → rtmp://127.0.0.1/live/<khóa>, từ đó đi đúng đường ống như OBS (on_publish đổi khóa thành tên kênh, thang mức, DASH, ghi hình, restream). Bấm Stop hoặc 10 giây không có dữ liệu thì đóng. Log ffmpeg/ingest.log không ghi khóa. Trang không phải HTTPS thì báo cần HTTPS.
- 9.7 Giao diện hoàn thiện (thiết kế lại toàn bộ, chủ đề "đêm sa mạc"): một font Manrope tự host, mọi màu là biến trong :root, sáng/tối theo máy kèm nút đổi (lưu `sh-theme`), điều hướng Home / Library / History và nút vàng Go live (điện thoại: thanh dưới). Trang chủ: bầu trời sao có sao băng, cửa sổ vòm chiếu kênh đang live (hoặc video mới nhất), các hàng Live now / Continue watching / Recently added. Player có thanh điều khiển riêng: Space/K phát-dừng, F toàn màn hình, M tắt tiếng, mũi tên trái/phải tua 5 giây (VOD), PiP, chọn chất lượng, nút về điểm live, "Tap to unmute"; xoay ngang trên điện thoại thì video phủ màn hình. Ảnh thu nhỏ kênh live là output thứ ba của FFmpeg thang mức (1 ảnh/5 giây, cao 270). Dashboard thêm cột "Pages open" (số trang đang mở qua SSE).
- Trạng thái mạng: rút mạng thì trang xem hiện "Connection lost. Playback starts again by itself when the network is back.", có mạng lại (sự kiện online) thì tự phát tiếp.
- Sửa lỗi tìm ra khi chạy check.sh: FFmpeg thang mức thêm -y. Trước đó phát lại ngay sau khi tắt thì FFmpeg cũ ghi thumb.jpg vào thư mục mới, FFmpeg mới hỏi "Overwrite? [y/N]", không có ai trả lời nên thoát mã 0 và kênh không chạy lại.
- check.sh g9: VOD API JSON, SSE event-stream, SSE kênh lạ 404, trang Library/History/Broadcast 200, file QR, ảnh thu nhỏ của VOD mới nhất, chat 1 tin/giây (gửi vào kênh test), khóa ingest sai 403.
- README.md: bảng thư viện ngoài phần streaming và giấy phép.
Kết quả đo trên VM phát triển:
- Phát 2 phút bằng OBS rồi tắt: 58 giây sau thư viện có mục mới kèm ảnh, mở ra phát được, chọn được 720p.
- Mở trang kênh chưa phát rồi bật OBS: 8 giây sau trang tự phát, không tải lại.
- Xem VOD đến 1:30, đóng tab, mở lại: hỏi "Resume from 1:30?", bấm Resume thì phát tiếp từ 1:30.
- Hai cửa sổ chat cùng lúc: tin tới ngay, "2 watching"; gửi tin thứ hai trong 1 giây thì báo "One message per second".
- Phát từ Chrome bằng camera giả (--use-fake-device-for-media-stream, không dùng webcam thật): kênh phone 1280x720 lên dashboard và trang xem; bấm Stop thì 22 giây sau có bản ghi trong thư viện.
- Lighthouse Mobile, chỉ Accessibility: 100 điểm cả 7 trang (home, watch live, watch VOD, library, history, go live, dashboard).
- Rộng 360 px: không có thanh cuộn ngang ở cả 7 trang; nút bấm cao từ 40 px.
check.sh g9: 44 OK, 0 ERROR (g7 SKIP chờ tên miền).
Minh chứng: Captures/G9 (50 hình): 1–19 code; 20–21 curl SSE và chat 204/429/404; 22–23 chat hai cửa sổ; 24 hộp QR; 25–26 mất mạng rồi tự phát lại; 27 kênh chưa phát; 28 tự phát qua SSE khi bật OBS; 29–31 xem tiếp từ 1:30; 32 trang lịch sử; 33–35 thư viện, chọn 720p, API và thư mục HLS; 36–39 phát từ trình duyệt (trang Go live, dashboard, trang xem, log); 40–44 giao diện tối và sáng; 45–47 điện thoại 360 px; 48–49 Lighthouse; 50 check.sh g9. Báo cáo Lighthouse đủ 7 trang: Captures/G9/lighthouse/.
Khác hướng dẫn (sẽ sửa vào PDF):
- Giao diện tiếng Anh: "Resume from 1:30?" thay "Xem tiếp từ 1:30?", "Channel main is not live yet..." thay "Kênh chưa phát", "The server is resting" thay "Máy chủ đang tạm nghỉ".
- Chế độ tối theo máy làm bằng matchMedia trong js/theme.js (gắn data-theme lên html) để có thêm nút đổi tay; hướng dẫn chỉ dùng @media (prefers-color-scheme).
- SSE ngoài chat và số người xem còn mang trạng thái kênh, nên tiêu chí "bật OBS thì tự phát" không phải chờ lần thử lại 15 giây.
- Thang VOD dùng chung ladderArgs của live (5 mức, segment 4 giây, -hls_playlist_type vod).
Còn tồn:
- 9.6 RTMP ngay trên web: chưa làm, để sau G10 (tuỳ chọn).
- Việc bạn làm khi cầm điện thoại (sau G7 có HTTPS): mở https://<dự-án>.vercel.app/broadcast, nhập khóa, bấm Go live, xem ở máy khác; quét QR Share trên trang xem bằng camera điện thoại.
- Bản ghi đang ghi mà nginx bị khởi động lại (install.sh restart nginx khi đang phát) thì chỉ còn file .flv trong /srv/streamhub/rec, vì exec_record_done bị dừng cùng nginx. Muốn đưa vào thư viện thì chạy tay: sudo -u streamhub /opt/streamhub/bin/record-done.sh /srv/streamhub/rec/<tên>.flv <tên>.
Lưu ý:
- Chrome không mở camera trên http://<IP>. Thử trên máy tính thì mở Chrome với --unsafely-treat-insecure-origin-as-secure=http://<IP>, còn bình thường dùng link HTTPS.
- Lịch sử chat và số người xem nằm trong RAM của Node, khởi động lại streamhub là mất (không cần cơ sở dữ liệu).
- Mỗi lần chạy check.sh tạo một bản ghi "Live on test" 16 giây; lần chạy sau xoá bản cũ.
- Playwright khi điều khiển Chrome qua CDP tự giả lập chế độ sáng; script chụp phải gọi page.emulateMedia({ colorScheme: null }) để giữ theo máy.
Việc tiếp: đồng bộ PDF hướng dẫn với repo (khác biệt G8, G9), rồi G10.

## G10 · Hoàn thiện: trang quản trị, log, README · iloriNox · 2026-12-06
Đã làm:
- Trang quản trị /admin/ (admin/index.html, admin.js, admin.css), nằm trên VM, không lên Vercel. nginx phục vụ từ /opt/streamhub/admin/ với Cache-Control no-cache và X-Frame-Options DENY. Tám tab: Overview, Channels, Restream, Quality, Videos, SRT, Logs, Account. Giao diện tiếng Anh, sáng/tối theo máy như trang xem, rộng 360 px không tràn ngang.
- Đăng nhập (server/auth.js): mật khẩu băm bằng crypto.scrypt có salt (`scrypt$salt$hex`), so sánh bằng timingSafeEqual. Lần đầu passwordHash trống thì sinh mật khẩu ngẫu nhiên, lưu bản băm, in một lần ra journal. Phiên lưu trong RAM, cookie sh_admin HttpOnly, SameSite=Strict, Path=/, 12 giờ (HTTPS thì thêm Secure). Sai 5 lần thì khoá 5 phút theo IP; IP lấy từ X-Real-IP do nginx gán, client tự gửi header này cũng bị nginx ghi đè. Mọi /api/admin/* (trừ login) thiếu hoặc sai cookie thì 401, trang tự quay về màn hình đăng nhập. Logout, đổi mật khẩu (sai mật khẩu hiện tại, hai mật khẩu mới khác nhau, ngắn hơn 8 ký tự đều bị từ chối).
- Overview: CPU, RAM, mạng vào/ra, đĩa trống (dưới 2 GB thì ô đỏ và cảnh báo), hai đồ thị 60 giây (CPU, bitrate vào), bảng kênh đang live (độ phân giải, fps, codec nguồn, bitrate, thời gian, người xem HLS, số trang mở, restream). Đọc GET /api/stats mỗi 2 giây.
- Channels: thêm kênh (1 đến 20 ký tự a-z, 0-9, gạch ngang), đổi khóa (hỏi lại), xoá kênh (hỏi lại; kênh đang live, đang là đích SRT hoặc có restream trỏ vào thì 409), bật/tắt ghi hình từng kênh, QR Larix. Khóa hiện dạng chấm cho tới khi bấm Show; Copy chép khóa mà không hiện.
- Ghi hình bật/tắt ngay cả khi đang live: nginx.conf để `record all manual`, live.js gọi /control/record/start|stop khi kênh lên sóng và khi đổi công tắc. Tắt thì nginx đóng file, record-done.sh remux sang MP4 ngay.
- Restream: ba thẻ YouTube, Facebook, Twitch: kênh nguồn, URL (phải là rtmp:// hoặc rtmps://), khóa (không bao giờ trả về trình duyệt, chỉ có hasKey), bật/tắt, trạng thái. Bật mà chưa có khóa thì 400.
- Quality: sửa thang mức (1 đến 8 mức, chiều cao số chẵn 144 đến 1080, không trùng, bitrate dạng 2800k/128k, ít nhất một mức bật), chọn codec H.264, H.265 (libx265, -tag:v hvc1) hoặc AV1 (libsvtav1, preset 12 cho ultrafast) và tốc độ mã hoá. Áp dụng cho buổi live và bản VOD kế tiếp. AV1 đặt maxrate bằng 1,5 lần bitrate (SVT-AV1 đòi maxrate lớn hơn bitrate).
- Player cho H.265/AV1: player.js tự đọc chuỗi codec từ init segment (hvcC ra hvc1.1.6.L93.90, av1C ra av01.0.05M.08, avcC ra avc1.64001f) rồi hỏi MediaSource.isTypeSupported. Trình duyệt không giải mã được thì trang xem báo "Cannot play" kèm hướng dẫn (đổi trình duyệt hoặc nhờ admin trả về H.264), không thử lại mãi.
- Videos: tải lên tới 4 GB (POST /api/admin/vod?name=…, thân request là file, Node ghi thẳng xuống /srv/streamhub/uploads, nginx client_max_body_size 4g, đĩa còn dưới 3 lần kích thước file thì 507), thanh tiến độ, Converting (H.264 thì copy, codec khác thì libx264; không có tiếng thì thêm tiếng câm AAC), Making HLS, Ready. Đổi tên (1 đến 80 ký tự), xoá (hỏi lại, xoá cả MP4 lẫn thư mục HLS, bỏ khỏi hàng đợi). Tên đổi hiện ngay ở trang Library công khai.
- SRT: cổng, latency, passphrase (che, có nút Show), kênh đích; lưu xong listener chạy lại với cấu hình mới.
- Logs: chọn file (app.log, rtmp-access.log, ffmpeg/*.log, nginx access/error), lọc theo mức, Follow (tải lại mỗi 3 giây), 200 dòng cuối (đọc tối đa 256 KB cuối file). app.log hiện dạng gọn "giờ mức sự kiện khóa=giá trị". Chỉ đọc được file trong danh sách, đường dẫn lạ trả 404.
- logger.js: app.log mỗi dòng một JSON {t, level, event, …}. conf/logrotate-streamhub: app.log và ffmpeg/*.log (su streamhub, copytruncate), nginx logs và rtmp-access.log (sharedscripts, postrotate gửi USR1 cho nginx); mỗi ngày, giữ 14 bản, nén.
- Khóa không còn lọt vào log: khối rtmp dùng `log_format nokey` (bỏ $name, vì lúc PUBLISH tên luồng chính là khóa); phát từ trình duyệt gửi khóa trong header X-Stream-Key (POST /api/ingest?seq=N, POST /api/ingest/stop) thay vì đặt trong URL; srt.js che cả passphrase dạng encodeURIComponent.
- install.sh: thêm gói logrotate, socat; chép admin/ ra /opt/streamhub/admin/ và logrotate vào /etc/logrotate.d/streamhub.
- record-done.sh và vod-sample.sh ghi ra file tạm rồi mv, để vod.js không bắt gặp MP4 đang ghi dở; record-done.sh xoá FLV sau khi remux thành công.
- check.sh g10: Services start at boot, Admin page 200, Admin page not in frames, Admin API needs login, Admin password hashed, App log is JSON lines, logrotate config valid, Recording started by API, RTMP log has no keys, No stream keys in repo, README run steps.
- README.md viết lại đầy đủ (tiếng Việt): tính năng, kiến trúc, yêu cầu, cài một lệnh, lấy mật khẩu quản trị, các tab, phát thử, VOD, HTTPS và Vercel, kiểm tra, bảng log, bảo mật, cây thư mục, lỗi thường gặp, thư viện.
Sửa lỗi tìm ra trong G10:
- rtmp-access.log ghi khóa phát ở dòng PUBLISH: đổi log_format như trên, thay khóa trong các dòng cũ bằng *** rồi gửi USR1 để nginx mở lại file.
- nginx access.log ghi khóa qua URL /api/ingest/<khóa> của G9: chuyển khóa sang header (CORS cho phép X-Stream-Key).
- srt.js, live.js, restream.js, vod.js: biến stream cục bộ trùng tên `log` che mất logger, lỗi TypeError khi ghi log: đổi tên thành `out`/`fd`.
- SVT-AV1 thoát mã 234 "Max Bitrate must be greater than Target Bitrate": maxrate AV1 nhân 1,5.
- set-domain.sh làm g7 luôn SKIP kể cả khi đã đặt tên miền: so theo mẫu your-name.*.
- logrotate -d trả 0 cả khi cấu hình hỏng: check tìm dòng bắt đầu bằng "error".
- Thư viện dồn nhiều mục "Live on test" vì check.sh xoá file khi vod.js đang xử lý: dọn ở cuối check.sh; vod.js gặp file đã bị xoá thì bỏ mục và thư mục HLS, không đánh dấu failed. Check ảnh thu nhỏ chỉ lấy mục Ready.
- `! git grep` báo OK giả khi thư mục không phải repo git: no_keys đòi phải có repo.
- check.sh xoá nhầm video upload có id bắt đầu bằng test- (rm test-*): rm_test chỉ khớp bản ghi kênh test (test-<10 chữ số>.*). Đã thử: upload test-clip-hevc còn nguyên sau check.sh.
- Bản cũ của record-done.sh không xoá FLV: VM phát triển còn 4,4 GB FLV từ G5 đến G9 trong /srv/streamhub/rec.
- Trang quản trị tràn ngang ở 360 px (chữ sr-only absolute trong bảng): .table position relative. Dãy chấm che khóa lệch dòng: align-items center.
Kết quả đo:
- Cài sạch bằng container Docker ubuntu:24.04 (24.04.5, systemd): install.sh chạy 2 phút 26 giây, nginx và streamhub active, mật khẩu được sinh, check.sh g10 55 OK, exit 0.
- curl đăng nhập sai 5 lần: 401 rồi 429; sau 5 phút đăng nhập lại được.
- Tắt Record của main khi đang live: config record false, MP4 328 MB vào vod ngay, FLV đã bị xoá; bật lại thì ghi file mới.
- H.265 (x265 ultrafast, 5 mức) trên kênh test, chạy một mình: HLS theo kịp thời gian thực; Chrome có GPU phát Auto 720p, 3,22 Mbps; Chrome không GPU báo Cannot play. Chạy cùng kênh main (OBS, H.264) và một job VOD: CPU 95%, HLS của test chậm 48 giây.
- AV1 (SVT-AV1 preset 12, 5 mức): FFmpeg khoảng 207% CPU; có job VOD chạy song song thì HLS chậm 7 đến 11 giây. Chrome không GPU giải mã AV1 bằng phần mềm: Auto chỉ lên 144p/240p (đệm dưới 4 giây nên ABR không tăng mức), chọn tay 720p thì phát được, 8 lần giật trong 2 phút.
- FFmpeg 6.1.1 ghi CODECS trong master.m3u8 sai cho HEVC (hvc1.1.4.L93.B01, init thật là hvc1.1.6.L93.90) và bỏ trống cho AV1. Đây là lý do player đọc codec từ init.
- Upload HEVC mkv 2,5 MB không có tiếng: chuyển sang H.264 + AAC câm trong 4 giây, Ready khi hàng đợi HLS tới lượt (6 phút, vì đứng sau 3 bản ghi).
- Khóa hiện tại của cả 3 kênh: có trong 0 file log (/var/log/streamhub, /usr/local/nginx/logs). logrotate -d nhận đủ hai khối, không có dòng error.
- Rộng 360 px: scrollWidth 345, bảng cuộn ngang trong khung.
check.sh g10: 55 OK, 0 ERROR (g7 SKIP chờ tên miền), trên VM phát triển và trên container cài sạch.
Minh chứng: Captures/G10 (73 hình): 1–20 code; 21 curl 401 rồi 429; 22–23 đăng nhập; 24–25 Overview; 26–32 kênh (khóa che, thêm kênh class-nt536, QR Larix, đổi khóa, xoá kênh); 33–35 tắt/bật ghi hình và kiểm chứng trên VM; 36–37 Restream; 38–40 Quality H.264 rồi H.265, master.m3u8 và ffprobe; 41–42 CPU khi chạy H.264 + H.265; 43–44 H.265 trên Chrome có GPU và thông báo Cannot play; 45–48 AV1 (lưu, ffprobe, phát 720p, bảng số liệu có giật); 49–50 chiều cao 721 bị chặn ở trình duyệt và ở API; 51–59 Videos (Converting, thanh tiến độ của lần upload thứ hai, xoá bản trùng, Ready, đổi tên, trang Library, log và thư mục HLS); 60 SRT; 61–64 Logs và kiểm tra khóa, logrotate; 65–66 Account; 67–69 điện thoại 360 px; 70–71 giao diện sáng; 72 check.sh g10 trên container Ubuntu sạch; 73 check.sh g10 trên VM.
Khác hướng dẫn (sẽ sửa vào PDF):
- API quản trị đều là POST JSON, không có tham số trong đường dẫn: /api/admin/channels/key, /channels/delete, /channels/record, /vod/rename, /vod/delete (thay DELETE /api/admin/vod/:id và POST /api/admin/record). Overview đọc /api/stats, không dùng SSE admin=1.
- Mật khẩu lần đầu in bằng tiếng Anh ("Admin password: …", theo quy ước code), nên lệnh lấy là sudo journalctl -u streamhub --no-pager | grep 'Admin password' | tail -1.
- rtmp-access.log do nginx ghi nên nằm ở khối có USR1, không dùng copytruncate; khối su streamhub chỉ gồm app.log và ffmpeg/*.log.
- check.sh g10 chạy bằng user thường (chỗ cần root dùng sudo -n). "No keys in nginx.conf" và "Config file mode 600" đã có ở g4, g5. logrotate -d kiểm bằng cách tìm dòng error vì mã thoát luôn là 0.
- FLV trong rec/ do record-done.sh xoá ngay sau khi remux, không phải vod.js.
- Thêm chọn codec H.265/AV1 và thông báo Cannot play (hướng dẫn chỉ có H.264).
- Bước 8 (VM sạch) thử bằng container Docker ubuntu:24.04 chạy systemd thay vì snapshot VMware.
- install.sh cài thêm logrotate (image tối giản không có sẵn) và socat (đầu nhận RTMPS giả của g4).
Còn tồn:
- Việc của bạn: cài trên VM VMware sạch và quay video (bước 8); video demo dự phòng (bước 9); phần cloud của G7 (Azure, DuckDNS, Vercel), sau đó gắn tag g7-xong; nhập khóa thật của YouTube/Facebook/Twitch ở tab Restream (G10 chỉ thử trường hợp bật khi chưa có khóa).
- Chưa thử lại trong G10: sudo systemctl restart streamhub khi đang live (tự nối lại trong 10 giây), khởi động lại VM.
- VM phát triển còn 4,4 GB FLV cũ trong /srv/streamhub/rec (bản G5 đến G9 không xoá). Dọn bằng: sudo find /srv/streamhub/rec -name '*.flv' -mmin +5 -delete (không có kênh nào đang ghi).
- VM 4 vCPU không gánh nổi H.265/AV1 5 mức khi còn kênh khác đang live hoặc đang có job VOD. Hôm demo để H.264.
- Video upload hiện "Converting" cả lúc đã chuyển mã xong mà đang chờ hàng đợi HLS.
- 9.6 RTMP ngay trên web: tuỳ chọn, làm cuối.
Lưu ý:
- Lấy mật khẩu quản trị: sudo journalctl -u streamhub --no-pager | grep 'Admin password' | tail -1, đăng nhập rồi đổi ngay ở tab Account. Quên mật khẩu: xoá admin.passwordHash trong /etc/streamhub/config.json, sudo systemctl restart streamhub, mật khẩu mới in ra journal.
- Chụp màn hình trang quản trị thì để khóa ở dạng chấm; QR Larix chứa khóa thật (khóa trong ảnh 28 thuộc kênh class-nt536 đã xoá).
- Chrome không có GPU (hoặc tắt tăng tốc phần cứng) không phát được H.265; Edge và Chrome có GPU phát được cả H.265 lẫn AV1.
Việc tiếp: đồng bộ PDF hướng dẫn với repo (05-f, 05-e ingest bằng header, 05-c g7, phụ lục), rồi 9.6 (tuỳ chọn).

## G9.6 · RTMP ngay trên web · iloriNox · 2026-12-06
Đã làm:
- Cầu nối WebSocket (server/rtmpws.js, 94 dòng, không thư viện): main.js bắt sự kiện upgrade ở /api/rtmp, trả 101 với Sec-WebSocket-Accept = base64(sha1(key + GUID)), giải khung có mask từ trình duyệt (opcode 2 dữ liệu, 8 đóng, 9 ping thì trả pong), gửi khung nhị phân không mask xuống. Mỗi kết nối nối thẳng tới net.connect(1935, '127.0.0.1'), có backpressure (pause/drain). Tối đa 100 kết nối (quá thì 503), sai đường dẫn hoặc thiếu header thì 400, khung không mask hoặc lớn hơn 1 MB thì đóng. app.log ghi rtmpws.open và rtmpws.close (IP thật, số giây, số byte).
- nginx: location = /api/rtmp đặt trước location /api/, chuyển Upgrade và Connection "upgrade", proxy_read_timeout 1h.
- RTMP client trong trình duyệt (web/js/rtmp.js, chạy được cả trong Node 24): bắt tay C0+C1, chờ S0+S1+S2 (3073 byte), gửi C2 là bản chép S1, rồi Set Chunk Size 4096. Tách chunk loại 0 đến 3, chunk stream id 1 và 2 byte mở rộng, extended timestamp. Xử lý message 1 (chunk size), 5 (window ack, gửi Ack mỗi cửa sổ), 4 (ping thì trả pong), 8/9 (tiếng/hình), 22 (aggregate), 18 (onMetaData), 20 (lệnh AMF0). Tự viết mã hoá và giải mã AMF0. Lệnh connect, createStream, SetBufferLength, play, seek, pause.
- Đóng gói fMP4 (web/js/fmp4.js, 80 dòng): init gồm ftyp, moov (mvhd, trak avc1/avcC và mp4a/esds, mvex/trex), timescale 1000; mỗi lần đẩy là một cặp moof (tfhd default-base-is-moof, tfdt v1, trun v1 có duration, size, flags, composition offset) và mdat.
- RtmpPlayer (web/js/rtmp-player.js): cùng giao diện với Player HLS (levels, bandwidth, ahead, sự kiện levels/level/live/offline/segment) nên bảng thống kê, đồ thị G6 và thông báo offline dùng lại được. Một SourceBuffer, chuỗi codec lấy từ avcC và AudioSpecificConfig. Đẩy dữ liệu mỗi 250 ms, giữ tối đa 20 giây phía sau. VOD: độ dài lấy từ onMetaData, tua bằng seek, dừng/chạy bằng pause, NetStream.Play.Stop thì endOfStream. Live: play với start -1, chậm hơn 4 giây thì nhảy về cuối đệm, UnpublishNotify hoặc mất kết nối thì báo offline. Chỉ nhận H.264 và AAC.
- Trang xem: hàng nút giao thức HLS, DASH (chỉ kênh live), RTMP. RTMP là watch.html?v=<id>&p=rtmp hoặc ?c=<kênh>&p=rtmp, nhãn "Live · RTMP" hoặc định dạng RTMP trong bảng thống kê. Mô phỏng mạng yếu ẩn khi dùng RTMP.
- scripts/rtmp-check.mjs: Node chạy cùng rtmp.js qua ws://localhost/api/rtmp, phát vod/sample.mp4 4 giây, đạt khi có onMetaData, khung hình chính, tiếng và timestamp tăng.
- check.sh g9 thêm 2 dòng: RTMP client file 200, RTMP over WebSocket.
Sửa lỗi trong lúc làm:
- Đọc chunk stream id mở rộng sai số byte cần chờ: sửa thành csid < 2 ? csid + 1 : 0.
- tkhd thiếu 4 byte (layer, alternate group) nên Chrome từ chối init: thêm be(0, 20) trước volume.
- Tua tới 45 giây bị đứng: nginx-rtmp gửi từ khung chính kế tiếp (49,6 giây) nên có khoảng trống trong đệm. Thêm skipGap: đệm có đoạn bắt đầu trong vòng 10 giây phía trước thì nhảy tới đó.
- Bitrate của mức hiện 0,13 Mbps (chỉ tính tiếng) rồi 0,00: tính theo số byte chia khoảng timestamp media nhận được trong mỗi giây; có videodatarate trong onMetaData thì dùng giá trị đó.
- RTMP không có tiếng (sau commit b5bfacb, bạn phát hiện khi bật tiếng): nginx gửi Vcfg, khung hình chính rồi mới tới AudioSpecificConfig, mà player mở MediaSource ngay ở khung hình đầu nên SourceBuffer chỉ có track hình. Sửa: chỉ mở khi đã có cấu hình tiếng, hoặc sau 30 khung hình vẫn chưa có tiếng (luồng không tiếng). check.sh không bắt được vì rtmp-check.mjs chỉ đếm gói tiếng nhận về, không giải mã; đo lại bằng webkitAudioDecodedByteCount của Chrome.
- Lệnh FFmpeg thử nghiệm (drawtext) báo lỗi và in URL phát kèm khóa của kênh test ra màn hình và /tmp: đã xoá log, đổi khóa kênh test (config.json vẫn mode 600, chủ streamhub), không tìm thấy khóa cũ trong /var/log/streamhub hay /tmp. Từ đó mọi output FFmpeg đều bỏ đi hoặc che bằng sed.
Kết quả đo:
- VOD sample.mp4 qua RTMP trên Chrome: 1080p, 3,29 Mbps, đệm khoảng 11,3 giây (player gửi buffer length 10 000 ms, nginx-rtmp gửi trước thêm 1 giây).
- Live cùng một luồng, đồng hồ vẽ vào hình ở bộ mã hoá: lúc 14:33:59.445, cửa sổ HLS hiện 14:33:50.266 (chậm 9,2 giây), cửa sổ RTMP hiện 14:33:57.133 (chậm 2,3 giây). Đệm RTMP khoảng 1,2 giây, HLS khoảng 6,9 giây.
- Tiếng sau khi sửa (Chrome, webkitAudioDecodedByteCount sau khoảng 5 giây): HLS 88 305 byte, RTMP 90 863 byte (trước khi sửa RTMP là 0). Tua tới 45 giây vẫn có tiếng; live RTMP số byte tiếng tăng đều.
- Tua tới 45 giây thì dừng ở 49,64 giây (khung chính kế tiếp), giống VLC. Dừng/chạy, xem hết, tua sau khi hết đều được.
- DevTools → WS: khung gửi đi có lệnh connect dạng AMF0; khung nhận có Window Ack 5 000 000, Set Chunk Size 4096, _result, khung media khoảng 65,5 kB.
- rtmp-access.log ghi PLAY "vod" và PLAY "live" từ 127.0.0.1 (đi qua cầu nối); IP thật nằm trong app.log.
check.sh g10: 57 OK, exit 0 (g7 SKIP chờ tên miền).
Minh chứng: Captures/G9-6 (39 hình): 1–4 code cầu nối; 5 nginx và main.js; 6–15 rtmp.js (AMF0, bắt tay, chunk, message, lệnh); 16–18 fmp4.js; 19–24 rtmp-player.js; 25 watch.js chọn giao thức; 26 check.sh; 27 install và curl ra 101; 28 Node phát vod/sample.mp4; 29–30 VOD qua RTMP trên Chrome và bảng thống kê; 31–32 DevTools khung WebSocket gửi và nhận; 33 live HLS (trái) và RTMP (phải) cùng đồng hồ; 34 tua 45 giây; 35 log cầu nối và rtmp-access.log; 36 check.sh g10; 37 diff sửa lỗi mất tiếng; 38 thứ tự gói nginx gửi (khung hình trước cấu hình tiếng); 39 Chrome giải mã tiếng ở RTMP ngang HLS (VOD, sau khi tua, live).
Khác hướng dẫn (sẽ sửa vào PDF):
- Đường dẫn /api/rtmp (không phải /api/rtmp-ws). File server/rtmpws.js, web/js/rtmp.js, web/js/fmp4.js, web/js/rtmp-player.js (không có thư mục web/js/rtmp/ và remux.js).
- Không có nút "Play over RTMP" riêng và nhật ký các bước cạnh player: dùng hàng nút giao thức HLS/DASH/RTMP và tham số p=rtmp; các bước giao thức xem trong DevTools → Network → WS → Messages.
- Chạy được cả live (rtmp://host/live/<kênh>), không chỉ app vod. Cầu nối không lọc app: phát lên vẫn phải có khóa đúng (hook on_publish), app vod chặn publish, nên cầu nối không mở thêm quyền nào so với cổng 1935.
Còn tồn:
- Phát sample qua RTMP trên Chrome máy này có chấm đen trắng trên hình, giống khi phát MP4 trực tiếp; HLS không bị.
- Chỉ một mức chất lượng (luồng gốc từ OBS hoặc file MP4), không ABR. Hình nguồn không phải H.264 thì báo lỗi codec; tiếng không phải AAC thì phát không có tiếng.
- rtmp-access.log thấy mọi lượt xem qua cầu nối là 127.0.0.1.
- Chưa thử qua HTTPS trên link Vercel (wss://<tên>.duckdns.org/api/rtmp), chờ phần cloud của G7.
Lưu ý:
- Khóa kênh test đã đổi: lấy bằng bash scripts/key.sh test.
- Không chụp ps khi có FFmpeg đang chạy (passphrase SRT nằm trong tham số).
Việc tiếp: cập nhật PDF hướng dẫn (v3.4) và Tong-ket-G0-G10.pdf.

## Đổi tên StreamHub thành 4Stream · iloriNox · 2026-12-06
Đã làm:
- Tên hiển thị: logo (chữ "4" màu nhấn, rồi "Stream"), tiêu đề mọi trang web và trang quản trị, chân trang, tên kết nối Larix ("4Stream RTMP", "4Stream SRT"), tên file CSV (4stream-<kênh>.csv), README.
- Tên nội bộ: thư mục /opt/4stream, /etc/4stream, /srv/4stream, /var/log/4stream; dịch vụ 4stream.service; luật xoay log /etc/logrotate.d/4stream (file trong repo: conf/4stream.service, conf/logrotate-4stream); check.sh, key.sh, install.sh, https.sh, record-done.sh, vod-sample.sh theo đường dẫn mới.
- User hệ thống (nginx và Node chạy bằng user này): fourstream. Quy ước tên user của Ubuntu (adduser) đòi bắt đầu bằng chữ cái nên không đặt là 4stream.
- localStorage và cookie: 4s-theme, 4s-history, 4s-name, 4s_admin (trước là sh-…). Lịch sử xem, tên chat, chủ đề đã lưu ở trình duyệt cũ không mang sang; phiên đăng nhập admin cũ hết hạn (phiên vốn nằm trong RAM).
- Repo GitHub đổi thành iloriNox/4stream (GitHub tự chuyển hướng link cũ).
- VM phát triển đã chuyển: dừng dịch vụ streamhub, gỡ unit và luật logrotate cũ, mv bốn thư mục sang tên mới (cùng ổ đĩa nên chỉ đổi tên), usermod -l fourstream streamhub và groupmod -n fourstream streamhub (giữ uid 999, gid 988 nên quyền file không đổi), rồi chạy install.sh. config.json vẫn mode 600, chủ fourstream, đủ 3 khóa kênh và mật khẩu quản trị. Dữ liệu không lưu đường dẫn tuyệt đối nên VOD, bản ghi, HLS dùng tiếp được.
Giữ nguyên:
- Các mục HANDOFF cũ (G0 đến G9.6) giữ tên và đường dẫn cũ vì là nhật ký. Lệnh nào trong đó còn dùng thì đổi streamhub thành 4stream (user hệ thống thành fourstream), ví dụ dọn FLV: sudo find /srv/4stream/rec -name '*.flv' -mmin +5 -delete.
- Ảnh minh chứng G0 đến G10 và G9-6 chụp trước khi đổi tên nên còn chữ StreamHub.
- VM phát triển vẫn dùng user streamhub-dev, máy streamhub-dev, thư mục ~/streamhub (không phải sản phẩm, đổi dễ hỏng SSH và đường dẫn).
- Tag cũ g0-xong đến g10-xong, g9-6-xong.
Kết quả: check.sh g10 57 OK, exit 0 (g7 SKIP chờ tên miền). git grep -ic streamhub (trừ HANDOFF.md) không còn kết quả. Trang chủ, trang xem (RTMP có tiếng), trang quản trị hiện 4Stream.
Minh chứng: Captures/Doi-ten-4Stream (8 hình): 1 file đổi tên và sửa; 2 diff logo, tiêu đề, unit systemd; 3 không còn chữ streamhub, các chỗ dùng user fourstream; 4 hệ thống sau khi chuyển (user, thư mục, quyền config, thư mục cũ không còn, dịch vụ chạy); 5 check.sh g10; 6 trang chủ; 7 trang xem chế độ RTMP; 8 trang đăng nhập quản trị.
Lưu ý:
- Máy đã cài bản cũ (ví dụ VM Azure nếu đã cài trước hôm nay) làm đúng các bước chuyển ở trên trước khi chạy install.sh, nếu không sẽ chạy song song hai dịch vụ cùng cổng 8090.
- Lệnh thường dùng: sudo journalctl -u 4stream, sudo systemctl restart 4stream, bash scripts/key.sh <kênh> (đọc /etc/4stream/config.json).
- Profile OBS và dự án Vercel (nếu đã tạo) đổi tên ở phía bạn; dự án Vercel tự theo repo đã đổi tên.
Việc tiếp: cập nhật PDF hướng dẫn và Tong-ket-G0-G10.pdf sang tên 4Stream.

## G9.8 · Đủ 14 tiêu chí ngay trên web (Studio, 1440p, an ninh) · iloriNox · 2026-12-06
Đã làm:
- Thang chất lượng 7 mức 1440p, 1080p, 720p, 480p, 360p, 240p, 144p (server/ladder.js). Mức bằng chiều cao nguồn H.264 là bản chép (copy, không mã hoá lại, đoạn 2 giây theo khung chính của nguồn); các mức mã hoá dùng đoạn 1 giây, ép khung chính mỗi giây và giới hạn 30 khung/giây (nguồn 60 khung/giây thì thêm fps=30) để VM 4 vCPU chịu được.
- Live HLS đoạn 1 giây (TARGETDURATION:1 ở các mức mã hoá). Player tính độ trễ theo đoạn dài nhất trong thang: delay = max(5, 2 × target lớn nhất + 2), tức 6 giây khi có mức copy 2 giây, 5 giây khi mọi mức 1 giây; điểm bắt đầu chọn theo thời gian (đoạn cuối cùng có start ≤ cạnh live − delay).
- ABR live: ngưỡng hoảng 0,5 giây đệm (VOD vẫn 2 giây), chỉ lên mức khi đệm ≥ max(2 × ngưỡng, delay − 2) và đã qua 10 giây từ lần xuống gần nhất.
- Kiểm tra mạng trên trang xem: Thật, Yếu 0,5 Mbps, Vừa 3 Mbps, Mạnh 25 Mbps (netsim phía server, có chú thích khi rê chuột).
- Studio (web/studio.html, web/js/studio.js, server/studio.js): người phát mở bằng khóa kênh (header X-Stream-Key, không cookie). Có: hướng dẫn nhanh và nút Go live; cách nối OBS (RTMP, RTMPS, SRT) với nút chép, khóa và passphrase SRT ẩn cho tới khi bấm Hiện; phát bằng camera ngay trên trình duyệt; bật/tắt ghi hình tự động và ghi ngay; tải video lên (tối đa 4 GB, thanh tiến độ, trạng thái chuyển mã); đổi tên, xoá video của chính kênh; restream lên YouTube, Facebook, Twitch hoặc RTMP tuỳ chọn, mỗi kênh một bộ khóa riêng; chat của chủ kênh (tên màu vàng có dấu ✓, chú thích Channel owner), xoá tin, cấm chat 10 phút.
- SRT riêng từng kênh (mỗi kênh một cổng UDP từ 9000 và passphrase riêng, sinh bằng crypto.randomBytes, nằm trong /etc/4stream/config.json).
- Restream riêng từng kênh (server/restream.js đọc cấu hình của kênh, log che khóa).
- Trang xem: huy hiệu REC khi kênh đang ghi, chú thích (title) cho các nút, chat báo lý do khi bị cấm.
- iPhone: web/js/mse.js dùng ManagedMediaSource khi không có MediaSource (gắn qua srcObject, lỗi thì dùng object URL).
- An ninh: RTMPS cổng 1936 (conf/rtmps.template, nginx stream proxy về 1935, cần chứng chỉ của G7); giới hạn /api/ 30 yêu cầu/giây mỗi IP (burst 200, quá thì 429), tối đa 400 kết nối mỗi IP; CSP chặt (script-src 'self', không script nội tuyến), X-Frame-Options DENY, nosniff, Permissions-Policy; chat không cho đặt tên chứa admin, 4stream, moderator hoặc trùng tên kênh.
- check.sh: g6 thêm "Ladder goes up to 1440p", "Live segments are 1 second"; g9 thêm Studio page 200, Studio wrong key 403, Studio opens with key, Chat name Admin refused; g10 thêm CSP on web pages, No inline scripts, API limit per IP (429).
Quyết định:
- Giới hạn 30 khung/giây ở các mức mã hoá: nguồn thử 1440p60 làm thang tốn khoảng 2,3 nhân, cộng chuyển mã VOD thì load average lên khoảng 14 trên 4 vCPU. Mức copy vẫn giữ khung/giây gốc.
- Bỏ trang broadcast.html cũ (phát camera) vào Studio; broadcast.html chỉ còn chuyển hướng.
Sửa lỗi trong lúc làm:
- Live 1440p tụt về 144p sau vài giây: mức copy (đoạn 2 giây) có cạnh live chậm hơn các mức mã hoá khoảng một GOP (đo: mức mã hoá chậm 2 đến 4 giây, mức copy 4 đến 5,7 giây khi máy tải nặng), player đặt độ trễ 3 giây theo mức thấp nên hết đệm ở mức copy. Đã kiểm tra PDT trừ tfdt bằng nhau ở mọi mức (chuyển mức theo PDT là đúng). Sửa: độ trễ theo target lớn nhất (commit d905655) và luật lên mức ở trên. Thử +3 thì độ trễ 10 đến 11 giây nên chọn +2.
- Hàng đợi chuyển mã VOD: video mới tải lên được xếp trước bản chuyển mã lại cũ (unshift), chạy nice 19.
- bash scripts/key.sh srt in ra undefined vì passphrase SRT đã chuyển vào từng kênh: nay dùng bash scripts/key.sh srt [kênh] (mặc định main).
Kết quả đo:
- Live sau khi sửa: giữ 1440p ổn định, độ trễ 5,6 đến 9,2 giây, đệm ở mức copy 1,6 đến 3,6 giây.
- Kiểm tra mạng: Yếu về 144p (ước lượng 0,45 Mbps), Vừa về 480p (2,6 Mbps), Mạnh lên 1440p (21,4 Mbps). Từ 1440p bấm Yếu thì đứng hình một lần rồi chạy tiếp.
- 50 người xem cùng lúc (scratchpad load.mjs, 50 player giả lập + 50 SSE): 9175 yêu cầu 200, 300 yêu cầu 204, 134,4 Mbps ra, thời gian phản hồi p50 12 ms, p95 36 ms, lớn nhất 99 ms, CPU VM 85 đến 90%.
- Giả lập điện thoại (Chrome DevTools): iPhone (có shim ManagedMediaSource) và Pixel 7 phát được HLS, VOD, DASH, RTMP; không tràn ngang; không lỗi console.
- Rà soát an ninh (security review trên diff efc45ae, d905655): không có lỗi mức cao hay trung bình. Ghi chú mức thấp: restream tới máy chủ RTMP do chủ kênh chọn (chỉ đẩy luồng của chính kênh); video người xem tải lên đi qua ffmpeg (mặc định ffmpeg chặn đọc file cục bộ); cấm chat dựa vào id trình duyệt gửi nên đổi id là lách được; tên giả bằng ký tự Unicode trông giống (tin thật của chủ kênh vẫn có dấu ✓); khóa restream có xuống dòng có thể chèn dòng giả vào log relay của chính kênh đó.
check.sh g10: 67 OK, exit 0 (g7 SKIP chờ tên miền).
Minh chứng: Captures/G9-8 (34 hình, ngoài repo): 1–3 VOD qua RTMP và HLS; 4–6 live 1440p, REC, menu 7 mức; 7–13 Studio (mở bằng khóa, hướng dẫn, OBS, SRT ẩn, kênh của tôi, ghi hình tắt/bật); 14 REC sau khi phát lại; 15–16 tải video lên và chuyển mã; 17 restream cần khóa; 18–21 chat (tên Admin bị từ chối, Studio xoá/cấm, người xem thấy lý do); 22–24 kiểm tra mạng Yếu, Vừa, Mạnh; 25 live DASH; 26–28 phát bằng camera giả của Chrome, người xem thấy, dừng; 29–32 giả lập iPhone và Android; 33 tải 50 người xem; 34 check.sh g10.
Còn tồn:
- RTMPS và cổng SRT ra Internet cần phần cloud của G7: mở TCP 1936 và UDP 9000 đến 9002 trên firewall/NSG, chạy scripts/https.sh để có chứng chỉ.
- Kết nối RTMPS đi qua proxy nên rtmp-access.log ghi IP 127.0.0.1.
- Chưa thử trên Safari thật (máy không có WebKit), chỉ giả lập bằng Chrome.
- OBS và khóa restream thật (YouTube, Facebook, Twitch) do bạn tự nhập trong Studio; không thử restream thật.
- Việc xoá bị bộ phân loại chặn nên chưa dọn: bản ghi của kênh test, bản ghi camera của kênh phone, video studio-upload-test và class-demo đã tải lên. Bạn xoá trong Studio (Videos) hoặc trang quản trị, rồi chạy sudo find /srv/4stream/rec -name '*.flv' -mmin +5 -delete.
Lưu ý:
- OBS nên đặt 1080p30 hoặc 1440p30, khung chính 1 đến 2 giây (khung chính 2 giây thì độ trễ 6 giây); độ trễ live thực tế 5 đến 10 giây.
- Nguồn 1440p60 cần đủ 4 vCPU; VM nhỏ hơn nên phát 1080p30.
- Người xem thử "Lan" đang bị cấm chat 10 phút trên kênh test (hết hạn tự gỡ); nguồn thử src1440 đã dừng.
- Danh sách id giao diện cho đợt làm lại giao diện: docs/ui-hooks.md.
Việc tiếp: cập nhật PDF hướng dẫn (v3.6) và Tong-ket-G0-G10.pdf.

## G7 · Phần cloud: Azure, DuckDNS, Vercel · iloriNox · 2026-12-14
Đã làm:
- VM Azure (IP 20.2.80.74) chạy 4Stream. Tên miền 4stream.duckdns.org, chứng chỉ Let's Encrypt cấp ngày 13/12/2026, hết hạn 13/03/2027.
- Web trên Vercel: 4stream-nt536.vercel.app (Root Directory web). Commit 7ac247c điền tên miền bằng set-domain.sh.
- Commit 90ab2b7: VOD qua HLS luôn đi CDN của Vercel, kể cả khi mở web từ DuckDNS (VOD_MEDIA trong web/config.js). Live HLS/DASH, RTMP, API đi thẳng Azure. CSP hai bên cho phép tên miền còn lại; set-domain.sh sửa thêm conf/security.conf.
- Tag g7-xong gắn vào 90ab2b7.
Kiểm tra từ bên ngoài (16/12, máy Windows, không SSH vào VM Azure):
- HTTPS, /api/health, /api/stats, /api/vod, CORS: đạt. Cổng 22 và 8090 đóng với máy lạ.
- CDN: segment VOD có x-vercel-cache MISS rồi HIT, Cache-Control max-age=86400 immutable; playlist max-age=1.
- Chrome trên cả hai link: VOD HLS 720p có tiếng, RTMP trên web (wss /api/rtmp) có tiếng; giả lập điện thoại không tràn ngang; không lỗi console.
- ffprobe rtmp://4stream.duckdns.org/vod/sample.mp4 ra h264 1280x720 và aac. RTMPS 1936: TLS hợp lệ. SRT 9000 đến 9002: sai passphrase bị từ chối (BADSECRET).
- An ninh: /stat 403, API admin 401, Studio và ingest sai khóa 403, chat tên Admin 400, bắn 700 yêu cầu thì có 429.
Phát hiện (sửa ở mục kế tiếp):
- Cổng 80 vẫn phục vụ cả trang: mật khẩu admin đi dạng rõ, camera trong Studio không chạy trên http.
- DuckDNS không nhận URL không có đuôi .html (/library, /watch?v=...), trong khi Vercel dùng dạng này.
- /admin trên Vercel ra trang 404 vỡ giao diện vì CSP chặn style của trang lỗi mặc định.
- Tên segment VOD cố định (seg-00000.m4s), cache 1 ngày: chuyển mã lại thì CDN có thể trả bản cũ.
- Trang chủ còn ghi 5 mức tới 720p. README chỉ ghi tải video ở trang quản trị, web không có lối vào upload cho người phát.
Chưa thử (cần nguồn phát): live HLS/DASH, ABR khi live, camera, OBS, ghi hình, restream thật, 50 người xem trên Azure.
Việc tiếp: Sửa sau G7.

## Sửa sau G7 · HTTPS bắt buộc, URL gọn, trang 404, upload cho người phát · iloriNox · 2026-12-16
Đã làm:
- conf/https.template: thêm khối cổng 80 cho đúng tên miền. /.well-known/acme-challenge/ phục vụ từ /opt/4stream/web để certbot gia hạn, còn lại 301 sang https://$host$request_uri. Khối mặc định cổng 80 (gõ IP, localhost) vẫn là HTTP nên check.sh và các lệnh nội bộ không đổi.
- conf/locations.conf: error_page 404 /404.html; location / dùng try_files $uri $uri.html $uri/ =404 nên mở được /library, /watch?v=... như trên Vercel; /admin chuyển 301 sang /admin/.
- web/404.html: trang lỗi cùng giao diện, dùng đường dẫn tuyệt đối (/css, /img, /js) vì trang này hiện ở mọi URL sai. Vercel tự dùng file này cho lỗi 404.
- web/vercel.json: redirects /admin/:path* sang https://4stream.duckdns.org/admin/:path* (307). set-domain.sh vẫn thay được tên miền trong file này.
- Upload cho người dùng: người phát có khóa kênh tải video ở Studio, tab Videos (tối đa 2 GB). Tính năng có từ G9.8 nhưng web không có lối vào và README chỉ ghi trang quản trị. Thêm nút "Upload a video" ở Library (id upload-link) mở studio.html#videos; mở khóa xong Studio vào thẳng tab Videos khi địa chỉ có #videos; màn hình mở khóa ghi rõ "to go live or upload videos".
- README: mục Video VOD ghi hai cách tải lên (Studio 2 GB cho người phát, trang quản trị 4 GB); bảng trang thay broadcast.html bằng studio.html, thang 7 mức tới 1440p; mục tên miền thêm bước chuyển HTTPS và /admin trên Vercel.
- server/vod.js: mỗi lần chuyển mã VOD có mã phiên Date.now().toString(36), tên đoạn thành seg-<mã>-00000.m4s và init-<mã>-720p.mp4. Video cũ giữ tên cũ vì không chuyển mã lại.
- web/index.html: "up to seven quality levels, 144p to 1440p".
- check.sh: g2 và hàm netsim không còn giả định tên seg-00000 (đọc tên đoạn từ playlist); g7 thêm HTTP goes to HTTPS, Vercel /admin to VM, Vercel 404 page; g9 thêm Library links to upload; g10 thêm Clean URLs, 404 page, /admin goes to /admin/.
- docs/ui-hooks.md: thêm upload-link và #videos.
Đã thử trên VM phát triển:
- install.sh và nginx -t đạt; /library, /watch?v=vod-sample ra 200; /nope ra 404 với trang Page not found; /admin ra 301.
- Chứng chỉ tự ký 1 ngày cho streamhub-dev.test: HTTP 301 sang HTTPS, giữ nguyên đường dẫn và query; /.well-known/acme-challenge/ không bị chuyển; HTTPS /library 200 qua HTTP/2; https /admin 301 sang /admin/; localhost vẫn HTTP 200. Xoá chứng chỉ thử, chạy lại install.sh, https.d trống.
- Upload bằng khóa kênh test trên Chrome: Library → Upload a video → Studio → chọn file 1080p 20 giây → Uploaded → Ready → phát 1920x1080. Không có khóa thì 403. Tên đoạn có mã phiên (seg-mxpp1qxv-00000.m4s). Hai video thử (user-upload, my-trip) đã xoá bằng API xoá của Studio.
- Vercel sau khi push: /library có nút upload, /admin 307 sang https://4stream.duckdns.org/admin/, /nope ra trang 404 mới.
check.sh g10 trên VM phát triển: 79 OK, 1 ERROR (HTTP goes to HTTPS, chờ VM Azure cập nhật).
Minh chứng: Captures/Sua-sau-G7 (23 hình, ngoài repo): 1–7 code; 8 cài và thử URL gọn, 404, /admin; 9–11 thử chuyển HTTPS bằng chứng chỉ tự ký rồi gỡ; 12–18 người dùng tải video qua Studio đến khi phát; 19 không có khóa bị 403 và tên đoạn có mã phiên; 20–21 trang 404 và /admin trên Vercel.
Việc bạn cần làm trên VM Azure:
- Trong thư mục repo: git pull && sudo bash scripts/install.sh && bash scripts/check.sh g10 (phải hết ERROR).
- Mở http://4stream.duckdns.org phải tự sang https; https://4stream.duckdns.org/library mở được.
- Chạy sudo certbot renew --dry-run một lần để chắc gia hạn vẫn qua được cổng 80.
Lưu ý:
- Tải video vẫn cần khóa kênh; người xem ẩn danh không tải lên được, để người lạ không làm đầy ổ đĩa VM Azure (còn khoảng 25 GB).
Việc tiếp: thử live trên Azure theo kịch bản demo, restream thật, dọn bản ghi thử trước buổi demo.

## Khách tải video không cần khóa · iloriNox · 2026-12-16

Yêu cầu của nhóm: người xem không có khóa kênh vẫn tải được video, giới hạn 200 MB một video, 5 lần (tổng 1 GB),
mỗi lúc một video. Hạn mức tính theo trình duyệt; xóa video thì được tải thêm. Mục này thay cho ghi chú "tải video
vẫn cần khóa kênh" ở mục trước.

Đã làm (commit c3c18ac):
- server/guest.js (mới): mã khách lấy từ header X-Guest-Id (32 ký tự hex do trình duyệt tạo), server chỉ giữ bản băm
  SHA-256. Hạn mức: 200 MB một file, tối đa 5 video và 1 GB đang lưu, tổng mọi khách 10 GB (507 khi đầy).
  Route: GET /api/guest/me, POST /api/guest/upload, /api/guest/videos/rename, /api/guest/videos/delete.
- server/vod.js: upload nhận chủ là kênh hoặc khách, mỗi chủ một file một lúc (409); lưu guest và bytes;
  /api/vod chỉ trả guest: true, không trả mã băm. Xóa video lúc đang chuyển định dạng không còn để lại bản mồ côi.
- server/main.js: route /api/guest/, CORS cho phép header X-Guest-Id.
- web/upload.html, web/js/upload.js (mới): trang tải lên cho khách, thanh hạn mức theo số video hoặc dung lượng.
- web/js/videos.js (mới): phần tải file và dòng video dùng chung cho Studio và trang khách. studio.js gọn lại.
- Library: nút Upload a video sang upload.html. Studio: dòng "No key? upload a video as a guest".
- Nhãn Guest upload ở Library, trang xem và tab Videos của admin.
- check.sh: g7 thêm "Vercel upload page"; g9 thêm 4 kiểm tra cho khách (trang 200, thiếu mã 400, quá 200 MB 413,
  tải lên rồi xóa).

Đã thử trên VM dev:
- API: thiếu mã 400, quá 200 MB 413, tải song song 409, video thứ 6 bị từ chối 403, khách khác xóa hộ 404,
  xóa của mình 204 rồi tải tiếp được.
- Trình duyệt: file 210 MB bị chặn ngay; my-trip.mp4 (1080p) tới Ready, phát 1920x1080, nhãn "Guest upload";
  đủ 5/5 thì báo "You can keep 5 videos"; xóa một video còn 4/5 và tải lại được. Studio vẫn tải và xóa bình thường.
- check.sh g10: 84 OK, 1 ERROR (HTTP goes to HTTPS, chờ VM Azure cập nhật).
- Ảnh minh chứng: Captures/Upload-khach/ (21 ảnh). Video thử đã xóa hết.

Việc cho người làm tiếp trên VM Azure: git pull && sudo bash scripts/install.sh && bash scripts/check.sh g10.

## Thiết kế lại web, phần 1: opening intro · iloriNox · 2026-12-16

Yêu cầu của nhóm: thiết kế lại web theo từng phần; mỗi phần có bản xem trước, nhóm duyệt rồi mới đưa vào web. Phần 1 là
opening intro của trang chủ. Bản xem trước (HTML, video máy tính và điện thoại, bảng khung hình) nằm ở Design/1-Trang-chu/.
Nhóm đã duyệt ngày 16/12.

Đã làm (commit 4aa49da):
- web/js/intro.js (mới), WebGL2, không thư viện. Trời đêm đen tím có sao thưa, đồi cát mờ ở 1/4 dưới. Hai dải cát vàng
  từ góc trên trái và góc dưới phải xoắn như lụa, gặp nhau ở giữa rồi nở thành đồng hồ cát có cát chảy. Đồng hồ nâng
  lên, gió cát kết thành chữ 4Stream, chữ hoá vàng kim, một vệt sáng lướt qua. Tổng 9 giây rồi mờ vào trang chủ.
- web/css/intro.css (mới) và web/fonts/cinzel-600-latin.woff2 (Cinzel 600, giấy phép OFL, tự host vì CSP chỉ cho
  font-src 'self').
- web/index.html: lớp phủ #intro và script ngay đầu body (không defer), để người đã xem không thấy màn đen nháy lên.
- Chạy một lần mỗi phiên trình duyệt (sessionStorage 4s-intro); thêm ?intro để xem lại. Bỏ qua bằng bấm màn hình,
  phím bất kỳ hoặc nút Skip intro. Không chạy khi máy bật giảm chuyển động hoặc không có WebGL2; khi đó font Cinzel
  cũng không tải.
- check.sh: g9 "Home opening intro", g7 "Vercel opening intro". README và docs/ui-hooks.md có mục intro.

Đã thử:
- check.sh g10: VM dev 86 OK (trước khi Vercel deploy, chỉ thiếu "Vercel opening intro"); VM Azure 87 OK, 0 ERROR.
- Trình duyệt trên VM dev, Vercel và DuckDNS: intro chạy, sau 9 giây gỡ lớp phủ và mở cuộn trang; bấm bỏ qua đóng
  trong khoảng 0,45 giây; phím Esc bỏ qua; quay lại trang chủ cùng phiên không chạy lại; ?intro chạy lại; chế độ giảm
  chuyển động không chạy; console không có lỗi CSP.
- Tốc độ: khoảng 108 fps ở 1920x1080 trên laptop dùng GPU AMD Radeon tích hợp; khung chậm chỉ trong 0,3 giây đầu khi
  màn hình còn đen. Vẽ chữ bằng canvas 2D mỗi khung từng gây khựng 100-150 ms nên phần chữ được vẽ bằng WebGL.
- axe-core (bộ chấm a11y mà Lighthouse dùng): 0 lỗi lúc intro chạy và sau khi intro tắt.

Phần tiếp theo: thiết kế lại phần còn lại của trang chủ, chờ nhóm gửi hướng dẫn.

## Intro mượt 120 fps, DuckDNS không còn giữ trang cũ · iloriNox · 2026-12-16

Nhóm báo: DuckDNS không có intro mà Vercel có; intro hơi lag, muốn ít nhất 60 fps.

Nguyên nhân DuckDNS: nginx không gửi Cache-Control cho HTML, CSS, JS. Trình duyệt tự đoán thời hạn cache (10% tuổi
của file) nên vẫn dùng index.html cũ chưa có intro. Vercel luôn gửi max-age=0, must-revalidate nên không bị.

Đã làm:
- conf/nginx.conf, conf/locations.conf: map theo Content-Type. HTML, CSS, JS, JSON, SVG gửi "Cache-Control:
  no-cache" (trình duyệt hỏi lại, file không đổi thì nhận 304); font giữ 7 ngày. Dùng expires nên các header bảo mật
  trong security.conf vẫn còn (add_header trong location sẽ làm mất chúng). HLS, DASH, API không đổi.
- web/js/intro.js: thêm đoạn chuẩn bị trước giây 0. Shader biên dịch song song (KHR_parallel_shader_compile). Nền
  trời, sương mờ và ba lớp đồi cát vẽ một lần vào texture, mỗi khung chỉ đọc lại rồi thêm sao, sương 3 tầng, ánh
  sáng. Chữ 4Stream dựng xong trước khi chạy. Chờ trang tải xong (tối đa 1,5 giây) rồi mới bắt đầu đếm giờ.
- Trang chủ bên dưới: lớp phủ để opacity 0.999 trong lúc chuẩn bị để trình duyệt vẽ sẵn trang (lần đầu phải biên dịch
  shader cho blur, drop-shadow). Trong lúc intro chạy, trang đứng yên: class intro-hold dừng animation CSS, sky.js vẽ
  sao một lần rồi chờ; khi intro có, hiệu ứng .reveal tắt (class intro-seen) vì intro đã là màn mở đầu.
- check.sh g9: "Web files revalidate" (trang chủ và intro.js có Cache-Control: no-cache, CSP vẫn còn).

Đo trên laptop (màn 120 Hz, GPU AMD Radeon tích hợp, Chrome mở toàn màn hình, trang chủ thật trên Vercel):
- Trước: 0-3 giây khoảng 70 fps, khựng 100-570 ms lúc trang tải; lúc bắt đầu mờ (8,1 giây) khựng 84-734 ms.
- Sau: 4 lần chạy, 0-9 giây đều 120 fps, không khung nào quá 12,5 ms. Lần đầu mở trình duyệt mới, các đợt khựng rơi
  vào đoạn đen trước giây 0 nên không thấy. Hình intro giống bản trước (so ảnh cùng thời điểm).
- Bỏ qua lúc đang đen, font không tải được, ?intro, giảm chuyển động, Esc: đều đúng; console không lỗi; axe 0 lỗi.

Lưu ý: ai đã mở DuckDNS trước bản này cần tải lại cứng (Ctrl+F5) một lần để bỏ bản cũ trong cache.

## Bỏ opening intro · iloriNox · 2026-12-16

Nhóm xem bản chạy thật và quyết định bỏ opening intro vì nhìn kỳ và rẻ tiền.

Đã làm:
- Xóa web/js/intro.js, web/css/intro.css, web/fonts/cinzel-600-latin.woff2. web/index.html, web/js/sky.js,
  README.md và docs/ui-hooks.md trở lại đúng như trước commit 4aa49da.
- check.sh: bỏ "Vercel opening intro" (g7) và "Home opening intro" (g9). "Web files revalidate" giờ kiểm tra
  js/home.js thay cho intro.js.
- Giữ phần sửa nginx của b79a2c3: HTML, CSS, JS, JSON, SVG gửi Cache-Control: no-cache, nên trình duyệt thấy ngay
  bản mới trên DuckDNS mà không cần tải lại cứng.
- Bản xem trước cũ vẫn còn ở Design/1-Trang-chu/ để tham khảo; không còn dùng trên web.
- install.sh: sau khi chép web, xóa các file trong /opt/4stream/web không còn trong repo (trừ .well-known của
  certbot). Trước đây file đã xóa khỏi repo vẫn nằm lại trên server, ví dụ intro.js và js/broadcast.js cũ từ G9.8.
- check.sh g10 trên VM dev: 86 OK, 0 ERROR (bớt 2 mục intro).

Phần thiết kế lại tiếp theo: chờ nhóm gửi hướng dẫn.

## Giao diện mới: trang chủ và các trang con · iloriNox · 2026-12-17

Nhóm vẽ tay bản nháp trang chủ, duyệt qua 5 bản xem trước (Design/2-Trang-chu/), rồi yêu cầu làm lại các trang con
cho đồng bộ và triển khai.

Trang chủ (web/index.html, css/home.css, js/home.js, img/home/, media/live-preview.mp4):
- Một màn hình, không cuộn: đêm sa mạc, hai cụm cung điện sát hai mép, ba nút tròn LIVE (mặt trời), Library (mặt
  trăng), History (mặt trời và mặt trăng), logo 4Stream góc trái trên.
- Rê vào LIVE: nút phóng 15% và chạy clip 10 giây trong lòng nút (viền tan mềm). Rê vào hai nút kia: nút và vòng
  hạt lấp lánh phóng 15%, hạt dày hơn.
- Chuyển động nền theo nhịp 10 giây: đèn cửa sổ lập lòe chậm, sao lấp lánh, một cơn gió kéo dải cát cuộn một vòng,
  mặt nước gợn nhẹ khi yên và gợn mạnh hơn lúc gió qua.
- Nút Pause animation (hiện khi bấm Tab) dừng mọi chuyển động; máy bật giảm chuyển động thì trang đứng yên; màn
  cảm ứng không tải clip.
- Bỏ danh sách kênh live, xem tiếp và bản ghi mới khỏi trang chủ (nhóm chốt trang chủ chỉ có ba nút). LIVE mở kênh
  main; các danh sách vẫn có ở Library và History.

Các trang con (404, library, history, watch, studio, upload, dashboard, admin):
- Giữ bố cục và mọi id JS. css/app.css viết lại theo trang chủ: nền trời đêm cố định (sao, quầng vàng chân trời),
  đốm sáng lấp lánh (js/night.js), chữ tiêu đề Cormorant Garamond, nút viền vàng và nút vàng có vệt sáng khi rê,
  thẻ video hình vòm có quầng sáng khi rê, bảng và hộp thoại kính tối viền vàng.
- Logo mới (img/logo.svg): ngôi sao bốn cánh trên vòm cửa, nút play ở giữa.
- Bỏ giao diện sáng và nút đổi sáng/tối (js/theme.js), bỏ js/sky.js và img/arch-tall.svg của trang chủ cũ.
- Sửa lỗi có từ trước: trang upload bị cuộn ngang ở màn 390 px.

Đo trên laptop (Chrome, màn 120 Hz):
- Trang chủ đứng yên 21 giây: 119,8 fps, 0 trong 2525 khung trễ (cửa sổ thường); F11: 1 khung 13 ms.
- Library, watch, dashboard: đứng yên và cuộn 120 fps; lần rê chuột đầu tiên có 1-3 khung chậm (trình duyệt chuẩn
  bị lần đầu), các lần sau 0 khung trễ. Bản cũ: watch khoảng 59 fps khi đứng yên.
- 10 cỡ màn hình không cuộn ngang; console không lỗi; axe 0 lỗi trên trang chủ.

## Mặt nước thật bằng WebGL · iloriNox · 2026-12-17

Nhóm phản hồi mặt nước cũ (các lớp SVG gạch sóng nghiêng qua lại) trông thô, cứng, như một lớp dán chồng lên. Làm
lại thành một mặt nước duy nhất có phản chiếu.

- js/water.js (worker, WebGL2, OffscreenCanvas): mỗi điểm ảnh là một điểm trên mặt hồ nhìn theo phối cảnh; độ nghiêng
  mặt nước là tổng 28 sóng sin. 18 sóng lặng dài, chậm, gần song song với bờ; 10 gợn ngắn chỉ có trong vùng gió.
- Màu mặt nước là phản chiếu bầu trời: shader tính lại đúng dải màu, quầng vàng và bóng bờ của img/home/oasis.svg rồi
  lấy màu theo tia phản xạ, nên mặt nước phẳng trông y như ảnh cũ, còn khi có sóng thì hình phản chiếu méo theo sóng.
- Vệt nắng vàng dưới nút LIVE là phản xạ của một nguồn sáng có kích thước thật (không phải ảnh dán), loang rộng khi
  mặt nước gợn; sóng nhỏ hơn một điểm ảnh được lọc bỏ nên mặt nước không nhấp nháy.
- Gió: cùng nhịp 10 giây với dải cát. Từ giây 3 đến 8,4, một vùng gợn đi từ phải sang trái cùng dải cát, sóng lặng
  lớn lên chút và trôi nhẹ sang trái, rồi lặng dần.
- Canvas phủ hết bề ngang hồ (bản thử đầu chỉ phủ khoảng giữa nên trên màn dọc lộ mép).
- Dự phòng: img/home/tide.svg (mặt nước tĩnh) khi bật giảm chuyển động hoặc không có OffscreenCanvas và WebGL2. Nút
  Pause và tab ẩn dừng cả worker.
- Bỏ tide-a..d.svg, glitz.svg, ruffle.svg, các đốm sáng `.shimmer` và keyframes swell, glitz, ruffle.
- Shader biên dịch nền (KHR_parallel_shader_compile, vòng lặp không trải phẳng, khoảng 110 ms trên luồng phụ). Bản thử
  đầu biên dịch liền 180 ms và chặn GPU lúc tải, làm trang bỏ bước chuẩn bị clip LIVE nên lần rê LIVE đầu khựng
  khoảng 100 ms.
- Chỉnh hình: các sóng khai báo bằng hàm wave() trong water.js; độ sáng vệt nắng là uniform glow (đang 5).

Đo trên laptop (Chrome, màn 120 Hz, cửa sổ 1540x788 và F11 1536x864):
- Đứng yên 9 giây: 119,8 fps, 0 khung trễ ở cả hai cỡ. Cả lượt đo (mở trang, đứng yên, rê ba nút): cửa sổ thường 1
  khung 14 ms; F11 2 khung (25 ms lúc bắt đầu rê Library, có từ trước). Bản cũ đo cùng ngày: khựng 178-189 ms lúc mở.
- Mỗi 10 ms mặt nước đổi trung bình 0,15 mức sáng khi lặng và 0,3 khi có gió, không có điểm nhảy.
- 10 cỡ màn hình không cuộn; ở 13 cỡ, mọi chỗ thấy mặt nước đều nằm trong canvas; axe 0 lỗi; console không lỗi.

## Hiệu ứng chuyển trang · iloriNox · 2026-12-17

Nhóm muốn thay kiểu chuyển trang tức thì bằng hiệu ứng mờ dần sang nền đen, có hạt lấp lánh tím Violet Indigo và
vàng Glamour Gold tỏa nhẹ, khoảng 2 giây, chỉ khi bấm chuyển trang.

- css/fade.css và js/fade.js, nạp trong `<head>` của index, library, history, watch, studio, upload, dashboard, 404
  và admin (không có ở broadcast.html, clock.html vì là trang cho OBS). Cách nối và các trường hợp bỏ qua ghi ở
  docs/ui-hooks.md, mục "Mọi trang".
- Bấm link sang trang khác cùng web: màn đen (#05030b, màu nền trời) phủ dần trong 0,56 giây; 60 hạt lấp lánh (40%
  tím, 60% vàng) và một quầng sáng nhỏ tỏa ra từ chỗ bấm (bấm Enter thì từ giữa link). Hết 0,56 giây mới đổi trang.
- Trang mới mở ra dưới màn đen với đúng các hạt đó ở đúng chỗ (vị trí bấm, hạt giống ngẫu nhiên và thời điểm bấm
  gửi qua sessionStorage), nên hạt bay liền mạch qua lúc đổi trang. Màn đen tan trong 0,8 giây khi trang mới đã có
  font và chạy đều 6 khung liền, sớm nhất 0,95 giây và muộn nhất 2 giây sau lúc bấm. Trên laptop màn đen bắt đầu
  tan ở khoảng 1 giây cho cả trang con lẫn trang chủ, trang hiện rõ ở khoảng 1,8 giây, hạt tắt hết trước 3 giây.
- Không có hiệu ứng khi: mở tab mới, Ctrl/Shift/Alt/Cmd-click, link tải file, link ra ngoài web, link về chính trang
  đang xem, link #main, nút Back/Forward, gõ địa chỉ hay tải lại trang, máy bật giảm chuyển động. Bấm thêm lần nữa
  trong lúc đang chuyển thì bỏ qua. Đổi HLS/DASH/RTMP ở trang xem là tải lại trang nên cũng có hiệu ứng.
- An toàn: nếu việc đổi trang bị hủy (ví dụ server trả 204), sau 5 giây màn đen tự tan và trang cũ dùng tiếp được.
  Quay lại trang cũ bằng bfcache thì màn đen tan ngay.
- Hai sprite hạt (vàng, tím) và quầng sáng là ảnh WEBP nhúng base64 trong fade.css, để trang mới có ngay ở khung
  đầu (bản thử đầu tải ảnh riêng nên trang mới thiếu hạt khoảng 0,4 giây). Ảnh nguồn và script tạo nằm ở
  Design/2-Trang-chu/_src/. Hạt tím dùng #B591FF và #6A44D8, sáng hơn Violet Indigo gốc vì màu gốc chìm trên nền đen.
- Màn đen để opacity 0,999 chứ không phải 1, để Chrome vẫn vẽ trang bên dưới và trang sẵn sàng khi màn tan.
- Quầng sáng dùng ảnh thay cho radial-gradient bo tròn: gradient bắt GPU biên dịch shader mới, khựng 132-150 ms ngay
  lúc bấm ở trang chủ.
- Class `is-fading` trên `<html>` làm thanh cuộn vàng trong suốt lúc chuyển, và chỉ gắn khi trang có thanh cuộn.
  Trang chủ không cuộn; gắn class ở đó làm trình duyệt tính lại style cả trang và khựng khoảng 30 ms.
- js/home.js: khi tab ẩn, flow() không đọc getAnimations() nữa. Lúc rời trang chủ, lệnh đó ép tính lại style 80 ms
  và làm chậm việc đổi trang. Nút Pause animation vẫn dừng đúng khung (đã kiểm: chênh lệch 0).
- Tắt hiệu ứng: bỏ hai dòng fade.css và fade.js trong `<head>` của các trang.

Đo trên laptop (Chrome, màn 120 Hz, profile đã mở web một lần):
- Lúc mờ dần (0-0,56 giây): 0 khung trễ ở cả ba lượt home → library, library → history, history → home. Trước khi
  sửa class `is-fading`, lượt từ trang chủ có 1 khung 29-34 ms.
- Khung đổi trang (dưới màn đen): 29-45 ms. Khi về trang chủ, trang chủ tải dưới màn đen có vài khung 20-41 ms.
- Từ lúc màn tan đến hết hiệu ứng: 0-2 khung 13-14 ms.
- Profile mới tinh (lần đầu mở web trên máy): trang đích còn biên dịch shader GPU lần đầu, hạt có thể đứng 0,2 giây
  (trang con) đến khoảng 1 giây (trang chủ) dưới màn đen; từ lần thứ hai thì hết.
- Kiểm tra logic bằng Playwright: 9 kiểu link bị bỏ qua đúng, thời điểm đổi trang và lúc màn tan, màn đen ở trang
  mới, bàn phím, bấm hai lần, giảm chuyển động (không hiệu ứng, đổi trang trong khoảng 100 ms), dữ liệu cũ hoặc hỏng
  trong sessionStorage bị bỏ, đổi trang bị hủy, bfcache, thanh cuộn; màn 390x844 cảm ứng chạy được; console không lỗi.
- Chưa thử: điện thoại thật, Firefox, Safari.

## Hạt lấp lánh hai màu · iloriNox · 2026-12-17

Nhóm xem hiệu ứng chuyển trang và muốn thêm hạt có màu gradient lai giữa tím và vàng để đẹp và lấp lánh hơn.

- Thêm loại hạt thứ ba: ngôi sao bốn cánh nửa tím (#A98BFF) nửa vàng (#FFD98A), chia theo đường chéo và hòa vào nhau
  qua lõi trắng ở giữa. Mỗi hạt loại này xoay sẵn 0, 90, 180 hoặc 270 độ (`rotate: var(--q)`), nên hướng tím và vàng
  mỗi hạt một khác mà ngôi sao vẫn đứng thẳng.
- Bản thử đầu dùng gradient tròn (lõi vàng ra đầu cánh tím, và ngược lại). Ở cỡ thật 10-27 px lõi trắng át màu, hạt
  trông trắng ngà hoặc tím nhạt nên bỏ. Kiểu chia chéo giữ được cả hai màu ngay ở cỡ 20 px.
- Số hạt từ 60 lên 72. Hạt lớn: 33% vàng, 27% tím, 40% hai màu; hạt bụi nhỏ chỉ có vàng hoặc tím (hạt hai màu nhỏ quá
  thì không thấy màu). Cả bộ: 49% vàng, 27% tím, 24% hai màu (đếm qua 20 lượt chuyển trang).
- Sprite mới: nguồn là Design/2-Trang-chu/_src/svg/glint-split.svg (build.py, hàm glints()), nhúng base64 trong
  fade.css như hai sprite cũ. fade.css từ 8,3 KB lên 10,4 KB.

Đo lại (Chrome, màn 120 Hz):
- Lúc mờ dần: 0-1 khung trễ (13-17 ms) ở cả ba lượt; khung đổi trang 32-47 ms như trước.
- Về trang chủ: lúc trang chủ khởi động dưới màn đen có 1-2 khung 25-72 ms. Đo xen kẽ 60 và 72 hạt, mỗi bên 4 lượt:
  60 hạt 30-58 ms, 72 hạt 25-40 ms, tức là như nhau. Khung chậm đến từ worker mặt nước vẽ khung đầu cùng lúc GPU vẽ
  trang chủ, không phải từ hạt.
- Sau khi màn tan: 0-2 khung 13-15 ms. fade-check và fade-edge đều đạt; console không lỗi.

## Gộp trang tải lên vào Library · iloriNox · 2026-12-17

Nhóm thử tải video từ điện thoại: vào Library, mục Uploads không thấy video vừa tải; phải bấm Upload a video sang
một trang khác mới thấy. Hai trang tách rời như vậy khó hiểu, nên gộp mọi thứ về tải lên vào mục Uploads của
Library.

- Vì sao không thấy: Library chỉ hiện video đã Ready và chỉ tải danh sách một lần khi mở trang. Video vừa tải còn
  Converting rồi Processing vài phút nên không có trong lưới. Server không lỗi.
- Mục Uploads giờ có khung Your uploads:
  - nút Upload a video: bấm là mở hộp chọn file, chọn xong là gửi luôn;
  - hai thanh hạn mức Videos (số video trên 5) và Storage (dung lượng trên 1 GB), thanh chuyển đỏ khi đầy;
  - dòng báo lý do khi nút bị khóa (video trước còn Converting, đủ 5 video, hết 1 GB);
  - thẻ video của trình duyệt này ở mọi trạng thái: Uploading N% có nút Cancel, Converting và Processing có thanh
    chạy, Failed chữ đỏ, Ready bấm để xem. Thẻ nào cũng có Rename và Delete (trừ lúc đang gửi).
- Bên dưới khung là Other uploads: video tải lên của người khác. Mục All vẫn là toàn bộ video đã Ready.
- Khi còn video chưa xong, trang hỏi server mỗi 3 giây; video xong thì báo "... is ready to watch." và video vào
  luôn mục All, không cần tải lại trang.
- Địa chỉ library.html#uploads mở thẳng mục Uploads; bấm chip thì địa chỉ đổi theo (#live, #uploads). upload.html
  chỉ còn chuyển về library.html#uploads cho link cũ; bỏ js/upload.js. Studio trỏ link "upload a video as a guest"
  về đây.
- Code: guest.js (mới) giữ mã khách và hàm gọi /api/guest/*. videos.js thêm postFile (XHR, báo phần trăm, hủy được),
  renameVideo, removeVideo; sendFile của Studio dùng lại postFile và chạy như cũ. ui.js: card() nhận thẻ không có
  link và icon riêng.
- Sửa thêm: trên điện thoại, quầng sáng quanh ảnh thu nhỏ rộng hơn thẻ 8% mỗi bên nên trang Library rộng 404 px thay
  vì 390 px: thanh điều hướng dưới bị lệch, nút Go live bị cắt. Thêm `overflow-x: clip` cho `.page`.
- check.sh: ba mục về trang upload cũ đổi thành "Vercel /upload redirect", "Library upload panel", "Upload page to
  Library". Tổng vẫn 86 mục.

Kiểm tra bằng Playwright trên server giả lập có CSP như thật, tốc độ gửi giới hạn 4 MB/s:
- 63 mục đạt, chạy 3 lần liền: tải lên, phần trăm tăng, Cancel, Converting khóa nút, Processing mở nút, Ready, đổi
  tên, xóa (focus về nút tải lên), file quá giới hạn, đủ 5 video, tìm kiếm, link #uploads, link cũ upload.html,
  sendFile của Studio.
- axe (WCAG 2 A/AA và best practice): 0 lỗi. Console sạch. Màn 1440 và 390 cảm ứng: không tràn ngang.

## Menu chất lượng, ABR nhảy thẳng mức, thang cho video dọc · iloriNox · 2026-12-17

Nhóm thử trên iPhone XS (Safari) và máy tính, thấy các lỗi sau:
- Menu chất lượng bị thanh địa chỉ của Safari che, chỉ bấm được tới 480p.
- Chữ trong menu chìm vào nền.
- Có nhãn 1024p, trong khi YouTube ghi 1080p.
- Thứ tự chưa đúng: phải là Auto rồi từ cao xuống thấp.
- ABR leo từng bậc 144p → 240p → 360p → 480p thay vì nhảy thẳng.
- Đổi mức (tự động hay chọn tay) phải F5 mới thấy hình đổi.
- Hộp Resume / Start over hiện cả khi F5 ngay tại trang xem.

### Nhãn mức theo kiểu YouTube

- Mỗi bản được gắn nhãn là bậc nhỏ nhất trong 144, 240, 360, 480, 720, 1080, 1440, 2160, 4320 mà khung T·16/9 × T
  chứa được nó, sai số 2%. Video dọc dùng khung T × T·16/9.
- Ví dụ:
  - 1920x800 và 1440x1080 → 1080p;
  - 576x1024 (video dọc cỡ TikTok) → 720p;
  - 406x720 → 480p.
- Code: hàm tierOf trong web/js/hls.js. Player đọc cả chiều rộng (RESOLUTION của HLS, width của DASH, metadata của
  RTMP).
- player.js sắp mức theo bậc, rồi diện tích, rồi bitrate. Các bản cùng bậc chỉ hiện một (bản lớn nhất). Chỉ có một
  bậc thì ẩn nút chất lượng.

### Menu

- Thứ tự từ trên xuống: Auto (kèm mức đang chạy), rồi từ cao xuống thấp.
- Menu là thẻ `<dialog>` và mở theo chỗ trống:
  - đủ chỗ phía trên nút thì mở kiểu popover trong khung xem;
  - không đủ chỗ (điện thoại, xoay ngang) thì mở bottom sheet trên top layer (showModal): cao tối đa 78dvh, cuộn
    được, chừa safe-area phía dưới, có nút Close và nền tối phía sau.
- Mục đang chọn có nền vàng, chữ tối. Mỗi mục cao 44 px (bottom sheet 48 px).
- Phím: Esc đóng menu, mũi tên lên/xuống đi giữa các mục. Đóng menu thì focus về lại nút.
- Điện thoại xoay ngang: khung xem nằm trên header (z-index 50).

### Thang chất lượng trên server

- server/ladder.js làm theo hướng và tỉ lệ của nguồn:
  - Mỗi mức là khung T·16/9 × T (video dọc thì đảo chiều). Scale giữ tỉ lệ (force_original_aspect_ratio=decrease),
    cạnh là số chẵn.
  - Mức gốc mang nhãn bậc của nguồn. Nguồn H.264 không có cờ xoay thì chép (copy); còn lại mã hoá lại.
- server/vod.js đọc cờ xoay bằng ffprobe -show_streams (side_data rotation hoặc tag rotate). Xoay 90/270 thì đổi
  rộng và cao.
- Ví dụ thang:
  - 576x1024 H.264 → 720p (copy 576x1024), 480p 480x854, 360p 360x640, 240p 240x426, 144p 144x256.
  - 1280x720 có cờ xoay 90 → 720p 720x1280 mã hoá lại, đứng đúng chiều, không còn cờ xoay.
- server/live.js truyền rộng, cao, fps và codec của luồng live vào thang.
- MARK đổi thành ladder-v3, nên mọi VOD được chuyển mã lại một lần sau khi cài. Job chạy nice 19; bản cũ vẫn phát
  cho tới khi bản mới xong.

### ABR (web/js/abr.js)

- Lên mức: nhảy thẳng tới mức cao nhất vừa với mạng, không leo từng bậc.
  - Ước lượng tự chốt về số đo mới khi mạng đổi rõ: 3 segment gần nhất đều lớn hơn 1,3 lần ước lượng cũ (lấy số
    nhỏ nhất trong 3), hoặc 2 segment gần nhất đều nhỏ hơn 0,7 lần, hoặc một segment tải lâu hơn thời lượng của nó.
  - Vẫn cần đệm ≥ 4 giây và đã qua 10 giây từ lần xuống gần nhất.
- Xuống mức: thẳng tới mức vừa với ước lượng, ví dụ 480p → 144p một bước.
- Đệm dưới 2 giây thì xuống thấp nhất, nhưng chỉ khi segment vừa rồi tải lâu hơn thời lượng của nó (hoặc vừa bỏ
  segment). Trước đây luật này bắn ngay sau mỗi lần lên mức, vì đệm vừa bị cắt chỉ còn 2-4 giây.
- Bỏ segment giữa chừng: chỉ xét khi đã tải quá nửa thời lượng segment, và chỉ bỏ khi phần còn lại không kịp tải
  trước khi hết đệm.

### Đổi mức thấy ngay

- Mỗi lần đổi mức (tự động hay chọn tay), player.js (dropAhead) xoá phần đệm phía sau segment chứa currentTime + 2
  giây (live: + 1 giây) rồi tải tiếp ở mức mới. Hình đổi sau khoảng 2-4 giây, không giật, không tải lại trang.
- ahead() gộp các khe dưới 0,5 giây giữa hai range, vì tiếng của hai mức lệch nhau khoảng 0,07 giây.
- skipGap chạy sau mỗi lần append và nhảy qua khe khi đầu phát cách cuối range dưới 0,2 giây.
- Lỗi cũ có từ trước cũng được sửa: resume tới giây chẵn (ví dụ 16,00) mà đệm bắt đầu ở 16,07 thì video đứng mãi
  (seeking, readyState 1).

### Hộp Resume / Start over

- Hộp chỉ hiện khi vào trang xem từ trang khác (Library, trang chủ...).
- F5 ngay tại trang xem thì phát tiếp tại chỗ cũ, không hỏi (performance navigation type là reload).

### Kiểm tra bằng Playwright

- Menu: Chrome, Edge, Brave và WebKit, mỗi trình duyệt 5 khung (1440x900, 1024x640, 375x635, 360x680, 812x340 xoay
  ngang cảm ứng), tổng 274 mục đạt:
  - mọi mục nằm trong màn và bấm được;
  - thứ tự đúng, chữ đủ tương phản;
  - phím Esc và mũi tên chạy đúng, focus quay về nút;
  - không tràn ngang.
- ABR: video 2 phút 5 mức, giới hạn mạng bằng CDP 0,5 → 3 → 0,5 Mbps:
  - 144p → 480p một bước, hình đổi sau 2,6 giây;
  - 480p → 144p một bước;
  - chọn tay 720p hiện sau 0,5-2,4 giây và giữ nguyên;
  - 0 lần giật.
- Resume:
  - từ Library hiện "Resume from 0:40?", Start over phát từ 0;
  - F5 không hỏi, phát tiếp 16,0 → 20,2.
- Chưa thử trên máy thật (iPhone, Android). WebKit trên Windows không có MediaSource nên chỉ thử giao diện menu,
  không thử phát.

## Hiệu ứng mở trang: fade in từ bóng đêm · iloriNox · 2026-12-17

Nhóm muốn thêm hiệu ứng khi mở trang web: fade in nhẹ nhàng từ bóng đêm, có quầng sáng (aura) mờ ảo tỏa ra mang
khí chất hoàng gia, cổ xưa kiểu Ả Rập, và vài hạt lấp lánh thưa thớt.

### Khi nào chạy

- Mỗi lần tải trang mới (mở tab mới, gõ địa chỉ, F5) ở các trang có fade.js: index, library, history, watch,
  studio, dashboard, 404 và admin.
- Không chạy khi:
  - tới bằng link trong web (đã có hiệu ứng chuyển trang);
  - quay lại bằng nút Back (navigation type back_forward);
  - tab đang ẩn;
  - máy bật giảm chuyển động.

### Diễn biến

1. Khung đầu tiên đã là màn đêm (#05030b), trang không chớp sáng.
2. Màn đêm giữ nguyên tới khi trang sẵn sàng: có font, chạy đều 6 khung liền, và trang chủ đã làm nóng xong (không
   còn class `is-warming`). Muộn nhất 2 giây sau khung đầu.
3. Quầng sáng nở ra ở giữa màn hình: lõi vàng nhạt, vòng vàng, quầng tím Violet Indigo loang rộng.
   - Phóng từ 0,3 lên 1,1 lần đường chéo màn hình trong 2,2 giây, sáng nhất ở khoảng 0,7 giây rồi tan dần.
   - Cùng lúc, 12 đến 28 hạt lấp lánh tùy diện tích màn hình (25 hạt ở 1440x900, 12 hạt trên điện thoại) rải đều
     khắp màn hình, bay lên nhẹ 16-56 px, lấp lánh rồi tắt.
4. 0,45 giây sau khi quầng sáng bắt đầu, màn đêm tan trong 1,4 giây. Trang bấm được ngay khi màn đêm bắt đầu tan.
5. Lớp phủ bị xóa khi hạt cuối cùng tắt, khoảng 3,5 giây sau lúc quầng sáng bắt đầu.

### Code và ảnh

- fade.js thêm dawn() và whenReady(); whenReady dùng chung với lúc tới trang bằng link, nên hiệu ứng chuyển trang
  chạy như cũ. Khóa chuyển trang cũ quá 4 giây hoặc hỏng thì chạy hiệu ứng mở trang.
- Ảnh quầng sáng: WEBP 160x160 (4,5 KB), nhúng base64 trong fade.css như các sprite cũ. Nguồn là
  Design/2-Trang-chu/_src/fade/aura.py. fade.css từ 10,4 KB lên 16,7 KB.
- Hạt dùng lại ba sprite cũ (vàng, tím, hai màu). Hạt hai màu chỉ dùng cho hạt lớn.

### Vì sao chờ is-warming

- Khi mới mở, trang chủ làm nóng video và mặt nước, có 1-2 khung dài 150-320 ms.
- Bản đầu thắp quầng sáng đúng lúc đó nên quầng sáng bị khựng. Giờ quầng sáng chờ trang chủ làm nóng xong.

### Đo bằng Chrome có GPU, màn 120 Hz, 1440x900

- Library và watch: 120 khung/giây suốt hiệu ứng, khung chậm nhất 8,7-11,7 ms, không khung nào trễ.
- Trang chủ: trung vị 120 khung/giây, khung chậm nhất 16,8 ms (trễ một nhịp, vẫn trên 60 khung/giây).
- Lần mở nguội đầu tiên của trang chủ còn một khung khoảng 170-200 ms, vì trang chủ làm nóng lâu hơn 2 giây.

### Kiểm tra bằng Playwright

- dawn-check, 21 mục đạt:
  - tối từ khung đầu, số hạt đúng;
  - thời điểm sáng và tan, lớp phủ được xóa;
  - F5 chạy lại; tới bằng link hay Back thì không chạy; giảm chuyển động thì không chạy;
  - không tràn ngang, console sạch.
- Chrome, Edge, Brave và WebKit, màn 1280x800 và 375x635: đúng thứ tự thêm lớp phủ → is-lit → is-open → xóa.
- fade-check (hiệu ứng chuyển trang) và fade-edge vẫn đạt.

## Trình phát trên điện thoại và menu chất lượng · iloriNox · 2026-12-17

Nhóm thử trên iPhone XS (Safari) và yêu cầu web không bị khuất hay che nút trên Chrome, Brave, Edge, Windows, iOS và
Android.

- Màn hẹp (từ 520 px trở xuống): thanh điều khiển phủ cả khung video dạng lưới; thanh tua nằm hàng riêng, các nút trên
  một hàng; QR và PiP lên góc trên bên phải (`.tools`). Trước đó ở 320-375 px thanh điều khiển rớt xuống 3 hàng che
  video, và nút "Tap to unmute" đè lên thanh tua.
- Từ 400 px trở xuống nút chất lượng chỉ còn chữ (bỏ icon); dưới 360 px bỏ tổng thời lượng, chỉ còn thời điểm đang xem.
- Màn cảm ứng: thanh tua cao 34 px cho dễ chạm; ẩn thanh âm lượng (iPhone không cho web đổi âm lượng, dùng nút cứng
  của máy; nút tắt/bật tiếng vẫn còn).
- "Tap to unmute" nằm trên thanh điều khiển; menu chất lượng nền đặc (trước hơi trong, chữ bên dưới lộ ra) và nằm trên
  mọi lớp của trình phát.
- Menu chất lượng tính chỗ trống từ phần đang thấy (dưới thanh trên cùng hoặc mép trên trình phát), nên khi trang đã
  cuộn, menu không tràn lên khỏi màn hình nữa mà mở dạng bảng dưới đáy (sheet) với đủ các mức.
- Studio: ô khóa kênh không còn tràn ngang 3 px trên WebKit ở 320 px.

Kiểm tra:
- compat.mjs (8 trang x 8 cỡ màn hình x Chrome, Edge, Brave, WebKit = 256 lượt): không tràn ngang, không nút nào bị
  che hay quá nhỏ trên màn cảm ứng. Còn 4 ghi chú cùng một chỗ: thẻ Up next trong cột bên dính (sticky) nằm dưới thanh
  trên cùng khi trang đã cuộn xuống; cuộn lên là thấy, nên đó là do cách quét. Lượt quét đầu (trước khi sửa) có 152
  ghi chú, phần lớn do chính bài quét (đã sửa bài quét), phần còn lại là các lỗi thật đã sửa ở trên.
- watch-bar.mjs: không nút nào bị che hay cắt ở 320, 360, 375, 430 px trên Chrome và WebKit; máy tính giữ nguyên.
- q-test 275 mục đạt (Chrome, Edge, Brave, WebKit x 5 cỡ màn hình); abr-test và resume-test đạt.
- Chưa thử trên iPhone và Android thật. WebKit trên Windows không có MediaSource nên chỉ thử giao diện, không phát.

## Hiệu ứng ngôi sao theo bản vẽ fade_vfx · iloriNox · 2026-12-17

Nhóm vẽ tay bản thiết kế hiệu ứng (`Project 3/draft/fade_vfx.jpg`), rồi góp ý sau khi xem bản đầu: chuyển động còn
nhịp ngắt (lớn lên, khựng lại rồi mới bật to hơn), ngôi sao trông như hình vẽ cứng, lộ đường nét. Bản này làm lại
hiệu ứng chuyển trang và hiệu ứng mở trang thành cùng một ngôi sao, để hai hiệu ứng nối với nhau thành một chủ đề.

### Bản vẽ và cách hiểu

- Dài tối đa 2 giây, ở giữa màn hình. Vùng ngôi sao phủ khoảng 35% màn hình: cạnh S là căn bậc hai của
  (0,35 x rộng x cao), ví dụ 673 px ở 1440x900, 339 px ở 390x844.
- Ba chặng nối liền nhau, không có chỗ dừng:
  1. Chấm sáng trắng nhỏ, vài hạt bụi trắng.
  2. Ngôi sao lớn và sáng dần, chuyển sang vàng Glamour Gold với quầng tím Violet Indigo, hạt nhiều hơn.
  3. Sáng nhất ở khoảng 1,2 giây, có sương tím xoáy chậm (aura), hạt dày và nháy nhanh hơn ("blink blink"), rồi tan.
- Ngôi sao không có nét cứng: mọi lớp là ánh sáng nhòe, trong suốt khoảng 60%, giống ánh sao thật.

### Diễn biến

- Mọi lớp lớn dần liên tục trong 2 giây theo một đường cong chậm dần duy nhất (`cubic-bezier(0.3, 0.55, 0.45, 1)`),
  không có điểm dừng hay bật lại.
- Độ sáng từng lớp là hàm trơn, tăng đều tới đỉnh ở khoảng 1,2 giây rồi tắt dần từ 1,25 đến 1,9 giây. Tia trắng mờ
  dần đúng lúc tia vàng sáng lên, nên ngôi sao đổi màu mà không tối đi.
- 46 hạt phát liên tục từ 0 đến 1,3 giây, về sau dày hơn: đầu tiên là bụi trắng, sau thêm hạt vàng, tím và hai màu.
  Hạt bay ra rồi cong dần lên trên; hạt phát càng muộn càng nháy nhanh.
- Chuyển trang: bấm link thì màn đen phủ dần trong 0,56 giây và ngôi sao bắt đầu; đổi trang ở 0,56 giây. Trang mới
  dựng lại đúng ngôi sao và cho nó chạy tiếp từ chỗ trang cũ dừng. Màn đen tan khi ngôi sao chạy được 1,05 giây và
  trang đã sẵn sàng; lớp phủ bị xóa khi ngôi sao tắt.
- Mở trang (F5, gõ địa chỉ, mở tab mới): màn đêm chờ trang sẵn sàng (có font, 6 khung đều, trang chủ đã làm nóng
  xong, muộn nhất 2,6 giây), rồi ngôi sao chạy 2 giây; màn đêm tan từ giây 1,05 của ngôi sao. Ở trang chủ, ngôi sao
  tan vào quả cầu Mặt Trời (LIVE) ở giữa màn hình.

### Vì sao bản trước có nhịp ngắt và cách sửa

- Mỗi đoạn keyframe có easing riêng (chậm ở hai đầu đoạn) nên ngôi sao chững lại ở từng mốc. Giờ cỡ chỉ có hai mốc
  (đầu, cuối) với một easing; độ sáng lấy mẫu mỗi 0,1 giây và nối thẳng (linear).
- Bản trước có một đoạn giữ nguyên cỡ (26% đến 47%) để che lúc đổi trang, rồi bật to ra: đó là chỗ "dừng rồi bounce".
  Đã bỏ, cùng với cơ chế tạm dừng ngôi sao khi trang chủ đang làm nóng.
- Trang mới từng đặt lại thời gian của ngôi sao thêm một lần ở khung sau, làm ngôi sao nhảy cóc khoảng 80 ms (sáng
  bừng lên một nhịp, đo được trên phim quay màn hình). Giờ trang mới chỉ đặt thời gian một lần rồi để ngôi sao chạy
  tiếp; phần chậm (nếu trang tải lâu) được cộng vào lúc màn tan và lúc xóa lớp phủ, tối đa 1,5 giây.

### Code và ảnh

- js/fade.js: star() dựng `.fade__veil`, `.fade__mist`, `.fade__halo`, `.fade__body`, tám `.fade__ray` (2 tím, 2 trắng,
  2 vàng, 2 chéo), `.fade__core` và 46 `.fade__spark` (biến `--x0 --y0 --dx --dy --up --s --d --w --t --p --a --q`).
- css/fade.css: mỗi lớp có hai animation, độ sáng (`star-*`, linear) và lớn dần (`star-*-grow`). Đường bay của hạt
  (`fade-burst`) là 11 mốc tính sẵn: ra ngoài chậm dần, lên trên nhanh dần.
- Tám ảnh WEBP mới (tổng khoảng 24 KB) nhúng base64 trong fade.css; fade.css khoảng 48 KB. Nguồn ở
  `Design/2-Trang-chu/_src/fade/star/` (star.py vẽ ảnh, tl.py là đường thời gian, build.py sinh fade.css từ
  fade.tpl.css; chạy lại cho ra đúng từng byte).
- Ngôi sao chỉ đổi opacity, scale, rotate, translate nên chạy trên compositor; không dùng gradient CSS hay filter.

### Đo (Chrome có GPU, màn 120 Hz, 1440x900)

- Mở trang Library và watch: 120 khung/giây suốt hiệu ứng, 0 khung trễ (3 lượt mỗi trang).
- Mở trang chủ: trung vị 119 khung/giây; 23-39 khung 17 ms (60 khung/giây) trong lúc màn đêm tan. Ẩn hẳn ngôi sao (chỉ
  còn màn đêm) đo được 24-30 khung như vậy, nên các khung này đến từ cảnh trang chủ hiện ra, không đến từ ngôi sao.
- Library sang History: 120 khung/giây, chỉ còn 2-5 khung trễ 13-49 ms đúng lúc đổi trang (0,6-0,77 giây). Ẩn ngôi
  sao hoặc ẩn trang thì vẫn còn đúng các khung đó (swap-cost.mjs): đó là lúc trình duyệt dựng trang mới.
- Về trang chủ khi trình duyệt đã mở trang chủ trước đó: ngôi sao liền mạch, khựng 50-75 ms lúc đổi trang. Lần đầu
  trong một profile mới tinh, GPU vẽ trang chủ lần đầu khoảng 1 giây nên ngôi sao đứng yên dưới màn đen lúc đó (như
  đã ghi ở mục "Hiệu ứng chuyển trang").

### Kiểm tra bằng Playwright

- dawn-check: 24 mục đạt (thêm: đủ 8 tia, các lớp và 46 hạt; ở giữa màn hình, cỡ 35%; sáng sau khi trang chủ làm nóng
  xong, không có lúc dừng).
- fade-check: 26 mục đạt (thêm: trang chủ tải chậm thì màn tan ngay sau khung đầu của trang). fade-edge đạt.
- Chrome, Edge, Brave và WebKit, màn máy tính và điện thoại: đúng thứ tự lớp phủ, 134-142 animation.
- Chưa thử trên điện thoại thật.

## Ngôi sao chỉ cho nút Mặt Trời, các trang khác mờ đen · iloriNox · 2026-12-17

Nhóm thấy hiệu ứng ngôi sao không cần ở mọi lần chuyển trang và góp ý:

- Chỉ khi bấm nút Mặt Trời (LIVE) ở trang chủ mới chạy hiệu ứng ngôi sao. Ngôi sao cần mạnh và sáng lấp lánh hơn
  khoảng 30%, thêm hạt lấp lánh màu đơn và gradient hai tông màu chủ đạo, thêm chi tiết nhỏ cho ấn tượng, vì nó chỉ
  dành cho nút này.
- Mọi chuyển trang khác chỉ mờ đen bình thường, mượt là được. Lúc mở web cũng bỏ ngôi sao, chỉ mờ đen.

### Ba kiểu hiệu ứng

- Nút Mặt Trời (link có `data-fade="star"`): màn đen phủ dần trong 0,56 giây và ngôi sao sinh ra ngay trên đĩa Mặt
  Trời (phần tử `data-fade-spot` trong link), không phải giữa màn hình. Đổi trang ở 0,56 giây; trang watch dựng lại
  đúng ngôi sao ở đúng chỗ và cho nó chạy tiếp. Màn đen tan (0,9 giây) khi ngôi sao chạy được 1,05 giây và trang đã
  sẵn sàng; lớp phủ bị xóa khi ngôi sao tắt ở 2 giây.
- Mọi link khác (Library, History, Home, logo, các trang khác): màn đen phủ dần trong 0,36 giây rồi đổi trang. Trang
  mới giữ màn đen tới khi sẵn sàng (có font, 6 khung đều, trang chủ làm nóng xong; muộn nhất 1,5 giây) rồi tan trong
  0,6 giây.
- Mở web (F5, gõ địa chỉ, tab mới): chỉ có màn đêm, tan trong 0,9 giây khi trang sẵn sàng (muộn nhất 2,6 giây).
- Vẫn bỏ qua khi máy bật giảm chuyển động, khi quay lại bằng Back và các link không phải trang trong web.

### Ngôi sao mới

- Sáng hơn khoảng 30%: tia, thân, quầng, lõi và sương tím đều sáng hơn; mọi lớp cùng đạt đỉnh ở 1,2-1,25 giây.
- 60 hạt bay ra (trước 46), sáu tông màu:
  - màu đơn: vàng Glamour Gold, tím Violet Indigo;
  - gradient hai tông: tâm vàng đầu tia tím, tâm tím đầu tia vàng, hạt nửa vàng nửa tím;
  - hạt vàng nhạt cũ làm điểm nhấn; hạt nhỏ là bụi sáng và hạt tím.
- Chi tiết mới:
  - hai vòng hạt chữ thập (8 và 10 hạt) quay chậm ngược chiều nhau quanh ngôi sao, mỗi hạt nháy riêng;
  - bụi sao 150 điểm quay chậm, lấp lánh bằng hai ảnh cùng vị trí khác độ sáng chuyển qua lại mỗi 0,34 giây;
  - vòng hào quang mềm lan rộng ra ở lúc sáng nhất;
  - hai tia chớp "Blink Blink": lần 1 ở 1,1 giây hình chữ X (xoay 45 độ), lần 2 ở 1,4 giây theo trục chính và to hơn.
- Vẫn là ánh sáng nhòe, không nét cứng; mọi lớp lớn dần theo một đường cong, không có nhịp dừng.

### Code và ảnh

- js/fade.js viết lại: `veil()` (màn đêm), `star()` (ngôi sao), `orbit()` (vòng hạt), `leave()`, `plain()`, `dawn()`.
- css/fade.css chỉ còn màn đêm (918 byte, trước khoảng 48 KB), nạp ở mọi trang như cũ.
- css/star.css (mới, khoảng 96 KB) chứa các lớp, keyframes và ảnh WEBP nhúng base64 của ngôi sao; chỉ nạp ở index.html
  và watch.html, nên các trang khác nhẹ đi khoảng 47 KB.
- index.html: link LIVE có `data-fade="star"`, đĩa Mặt Trời có `data-fade-spot`; thêm dòng star.css. watch.html thêm
  dòng star.css.
- Nguồn ảnh và keyframes ở `Design/2-Trang-chu/_src/fade/sun/` (star.py vẽ ảnh, tl.py là đường thời gian, build.py
  sinh star.css từ star.tpl.css; chạy lại cho ra đúng từng byte).
- Ảnh WEBP giữ quality 88, alpha 85: thử alpha 70 (nhẹ hơn) thì thấy vân bậc trên quầng sáng mềm.

### Đo (Chrome có GPU, màn 120 Hz, 1440x900)

- Trang chủ sang watch bằng nút Mặt Trời, 11 lượt trong cùng một trình duyệt (không tính lượt đầu): khựng 31-49 ms
  đúng lúc đổi trang (bản trước 40-45 ms), ngoài ra chỉ lẻ tẻ 1 khung 13-19 ms; GPU không còn khối việc nào quá 4 ms.
  Có 1 lượt khựng thêm 43 ms ở 1,44 giây, 10 lượt còn lại không có.
- Lượt đầu tiên ngay sau khi mở trình duyệt: khựng 236 ms khoảng 0,45 giây sau khi tới watch (bản trước 299 ms ở cùng
  chỗ). Ẩn cả trang lẫn ngôi sao vẫn khựng 313-335 ms, nên đây là lúc trình duyệt vẽ trang lần đầu khi bộ nhớ đệm GPU
  còn trống, không do ngôi sao; từ lượt thứ hai không còn.
- Chuyển trang thường (Library sang History; trang chủ sang Library bằng nút Mặt Trăng), 3 lượt mỗi đường: màn đen
  bắt đầu tan ở 0,47-0,71 giây sau lúc bấm, 0 khung trễ trong lúc trang cũ tối dần và lúc trang mới hiện ra. Các khung
  trễ còn lại (14-148 ms, lớn nhất ở lượt đầu) đều rơi vào lúc màn hình đen hẳn nên không thấy.
- Mở web: trang chủ giữ màn đêm tới khi làm nóng xong (khoảng 2,7 giây trên máy đo, như bản trước) rồi tan trong 0,9
  giây; bản trước còn chờ thêm 1,05 giây cho ngôi sao nên giờ trang chủ hiện ra sớm hơn khoảng 1 giây. Library tan
  sau 0,12 giây, watch sau 0,23 giây.

### Kiểm tra bằng Playwright

- fade-check2: 37 mục đạt (link thường chỉ có màn đen, đổi trang ở khoảng 0,36 giây; nút Mặt Trời ra ngôi sao đúng
  tâm đĩa Mặt Trời, trang watch dựng lại đúng các hạt; nút Mặt Trăng ra màn đen; Enter trên nút Mặt Trời ra ngôi sao,
  bấm hai lần chỉ tính một; giảm chuyển động; khóa cũ hoặc hỏng).
- open-check: 21 mục đạt (mở trang chỉ có màn đêm; trang chủ tan sau khi làm nóng xong; Library 0,12 giây, watch 0,23
  giây; xóa lớp phủ 1 giây sau khi tan).
- sun-engines: Chrome, Edge, Brave và WebKit, màn máy tính 1280x800 và điện thoại 375x635: 32 mục đạt (mở trang chỉ
  có màn đêm; nút Mặt Trời ra ngôi sao đúng tâm đĩa, 200-212 animation; trang watch dựng lại ngôi sao; link thường
  chỉ có màn đen).
- WebKit màn điện thoại, 24 lượt bấm nút Mặt Trời mỗi bản: cả bản mới lẫn bản trước đều tới watch sau 0,93-1,25
  giây. Lúc đầu có 3 trong 22 lượt WebKit đổi trang chậm hơn 5 giây; đo lại riêng thì 48 lượt đều bình thường, chưa rõ
  nguyên nhân. Nếu gặp, màn đen tự tan sau 5 giây, trang cũ hiện lại, rồi trang watch mở ra như lúc mở web.
- Chưa thử trên iPhone và Android thật.

## Rà lại checklist trên web thật, camera 30 khung/giây, check.sh không phát lại luồng thử · iloriNox · 2026-12-18

Nhóm yêu cầu mọi tính năng phải đạt toàn bộ checklist. Đã chạy lại từng mục trên Azure (kênh phone, không bật phát
lại) bằng Playwright và FFmpeg, rồi sửa hai lỗi tìm thấy.

### Kết quả từng mục (Azure, 2026-12-17)

- 1 VOD qua RTMP: `watch.html?v=vod-sample&p=rtmp` hiện "On demand", phát qua WebSocket `/api/rtmp`, có tiếng sau
  khi bấm "Tap to unmute". `ffprobe rtmp://4stream.duckdns.org/vod/sample.mp4` ra H.264 1280x720 + AAC, 20 giây.
- 2 VOD qua HLS: phát, tua tới 60% vẫn phát; playlist và đoạn lấy từ `4stream-nt536.vercel.app/cdn`.
- 3 Live HLS: "Live · HLS", 1280x720, có tiếng.
- 4 Camera: Studio → Go live → This browser → Go live: "On air", trang watch "Live · HLS" 1280x720 có tiếng.
- 5 Phần mềm mã hóa: đẩy RTMP (1935) và RTMPS (1936) đều lên live 1280x720 30 khung/giây (dùng FFmpeg thay OBS).
- 6, 7, 12.1 Phát lại: thử trên dev VM với đích giả `scripts/fake-sinks.sh` (YouTube, Facebook qua RTMPS, Twitch):
  mỗi đích nhận đủ 20 giây H.264 1280x720 + AAC; Studio đổi "Starts when you go live" → "Sending"; cấu hình dev VM
  đã trả lại như cũ. Trên Azure, log relay YouTube của kênh test kết nối được; Facebook lần nào cũng "Input/output
  error" lúc publish (xem bên dưới).
- 8 Chọn độ phân giải: menu "Auto (720p), 720p, 480p, 360p, 240p, 144p"; chọn 480p ra 854x480, 360p ra 640x360.
- 9 Theo mạng: "Weak" xuống "Auto 144p", "Strong" lên lại "Auto 720p"; có nhật ký đổi mức và "Download CSV".
- 10 Ghi hình: mặc định "Record every live automatically" bật (kênh không có `record` trong cấu hình là bật). Dừng bản
  ghi 209 giây thì 50 giây sau có video; bản ghi tay 24 giây có video sau 27 giây. Studio và trang watch đều hiện REC.
- 11 Thống kê: dashboard có dòng `phone | 1280x720 | 30 | H264 | ...`; mở thêm một cửa sổ xem thì HLS viewers 1 → 2.
- 12.2 DASH: "Live · DASH", manifest `application/dash+xml`.
- 12.3 SRT: FFmpeg caller tới cổng 9001 có passphrase: "Live · HLS" 1280x720 có tiếng.
- Các video thử ("Live on phone") đã xóa khỏi Library.

### Sửa 1: luồng camera báo 1000 khung/giây

- WebM của MediaRecorder dùng nhãn thời gian 1 ms, nên FFmpeg trong `server/ingest.js` ghi FLV 1000 khung/giây: Studio
  hiện "720p 1000 fps", dashboard cột FPS là 1000, khung khóa lệch (1,025 giây; 2,024 giây). Các mức chuyển mã vẫn bị
  chặn ở 30 nên vẫn xem được.
- Thêm `-r 30`: luồng đều 30 khung/giây, khung khóa đúng mỗi 1,000 giây, Studio hiện "720p 30 fps".

### Sửa 2: check.sh không đẩy luồng thử lên nền tảng thật

- Trên Azure kênh test đang bật "Send my live here" cho YouTube và Facebook (có key). Mỗi lần chạy g3/g6/g8/g10,
  `test_on` đẩy 16 giây hình thử vào kênh test nên relay cũng đẩy hình thử đó lên YouTube.
- Nay check.sh đọc cấu hình trước: nếu kênh test có đích phát lại đang bật và có key thì không đẩy luồng thử, 10 mục
  cần live in `SKIP ...: channel test restreams to YouTube, Facebook`. Tắt phát lại của kênh test thì các mục đó chạy
  lại như cũ. Thử trên dev VM: 76 OK + 10 SKIP, không có lần publish nào vào kênh test.

### Ghi chú

- Facebook: Azure tới `live-api-s.facebook.com:443` được (TLS 1.3, chứng chỉ hợp lệ); key sai thì Facebook trả lời
  rõ "Publish Rejected: Invalid URL". Key đang lưu (dạng `FB-...`, 46 ký tự) thì bị ngắt ngay lúc publish, nên key
  đã hết hạn hoặc buổi live trong Live Producer đã đóng. Hôm demo cần lấy key mới rồi dán lại trong Studio.
- Twitch: kênh nào trên Azure cũng chưa có key Twitch.
- Camera giả của Chrome 159 (`--use-fake-device-for-media-stream`) trên máy Windows này trả về track hình đã "ended",
  nên luồng chỉ có tiếng. Khi thử tự động, dùng thêm `--use-file-for-fake-video-capture=<tệp .mjpeg>`.
- Chưa thử trên điện thoại thật và chưa thử phát lên YouTube, Facebook, Twitch thật trong lượt này.

## Giao diện truyện tranh (storybook) · iloriNox · 2026-12-18

Nhóm muốn cả web trông như một cuốn truyện tranh vẽ tay kể chuyện Aladdin, theo hình mẫu nét mực vẽ trên giấy trắng,
màu là màu nước, và trang nào cũng có màu chứ không riêng trang chủ. Làm trên nhánh `storybook`, kiểm tra xong mới
gộp vào main.

- Trang chủ là bìa sách đêm: trời màu nước tím, hai cung điện nét mực có đèn nhấp nháy, ba huy chương (Mặt Trời là
  LIVE, Mặt Trăng là Library, nhật thực là History) có dải tên và sao quay quanh. Bỏ mặt nước WebGL (js/water.js) và
  các đốm sáng (js/night.js); mọi chuyển động là CSS, nút Pause animation dừng tất cả.
- Trang con là giấy trắng ngà, nét mực tím đen, lớp màu nước dưới nét mực. Mỗi trang một màu (thuộc tính
  `data-wash` trên `<main>`): Library, Dashboard, admin tím; History, Watch, 404 vàng đất; Studio đỏ son.
- Đầu trang con có một hình vẽ chương: Library hang báu vật, History quyển sách, Studio cây đèn, Dashboard và admin
  la bàn sao, 404 tờ giấy rời, mục tải lên trong Library tấm thảm bay. Tên trang dùng chữ vẽ tay.
- Khung, nút, ô nhập, tab, ô số liệu là nét vẽ tay (`border-image` từ img/ink/*.svg). Tab và ô số liệu tô màu nước
  luân phiên tím, vàng đất, đỏ son. Vàng kim chỉ dành cho thứ đang live (huy hiệu Live, khung video đang phát).
- Chữ: Shantell Sans cho tiêu đề và nút, Alegreya Sans cho chữ thường (OFL, tự host). Bỏ Manrope và Cormorant
  Garamond.
- Chuyển trang: một tờ giấy lật vào (0,4 giây) rồi lật ra ở trang mới (0,5 giây); về trang chủ thì tờ giấy màu đêm.
  Ngôi sao khi bấm nút LIVE ở trang chủ giữ nguyên.
- Menu chất lượng: viền thẳng màu kem, góc vuông. Lúc thử, viền bo góc làm lần mở menu đầu tiên tốn 75-85 ms cho
  GPU vẽ; góc vuông còn 25-34 ms.
- Ô số liệu ở trang xem (Playback stats) được xuống dòng trên điện thoại, không còn tràn khỏi khung.
- Chuyển trang: tải lại trang (F5) hoặc bấm Back không hiện tờ giấy lật; vòng chờ khung hình dừng khi trang đã
  hiện (trước đây chạy mãi trên màn hình 30 Hz).
- Ô số liệu ở Dashboard: số giữ trên một dòng (trước đây "27.9 / 40.0 GB" bị xuống dòng); trên điện thoại mỗi ô
  chiếm cả hàng.
- Bỏ web/kit.html (trang mẫu linh kiện, nay để trong thư mục thiết kế, chỉ dùng khi kiểm tra) và các file không còn
  dùng: font Manrope, Cormorant Garamond, js/night.js, js/glow.js (ánh sáng quanh video đã ẩn nhưng vẫn đọc
  hình mỗi 0,8 giây), img/arch-wide.svg; ảnh mẫu img/kit/ chuyển về thư mục thiết kế. Biểu đồ trang quản trị
  dùng font Alegreya Sans.
- Giữ nguyên mọi id mà JavaScript dùng và mọi tính năng; docs/ui-hooks.md đã ghi lại phần chuyển trang và trang chủ
  mới.
- Ảnh, khung và hình vẽ tạo bằng script Python trong thư mục thiết kế của nhóm (`Design/3-Storybook/_src/`, ngoài
  repo); muốn sửa hình thì sửa script rồi chép lại.

Đã kiểm tra:
- 8 trang (Library, History, Watch, Studio khóa và đã mở, Dashboard, 404, admin) ở 1440, 768, 390, 320 trên Chromium
  và WebKit: không cuộn ngang, có hình chương, tab và ô có màu nước, chữ tương phản tối thiểu 4,5:1 với lớp màu nước
  phía sau.
- 8 trang ở 1440, 1024, 768, 430, 390, 360, 320 và 844x390 (ngang) trên Chromium và WebKit: không lỗi console,
  không vi phạm CSP, không có gì nằm đè lên nét khung trang.
- Nét khung đều và liền ở tỉ lệ màn hình 1; 1,25; 1,5; 2; 3.
- Kịch bản checklist trên dev VM (VOD, camera, live, ghi hình) đạt. Mục 9 (ABR xuống mức khi mạng yếu) không xuống
  vì luồng thử trên dev VM chỉ 0,14 Mbps ở 720p, thấp hơn mức Weak; mục 12.4 kiểm tra tên máy Azure. Cả hai đã đạt
  trên Azure ở lượt kiểm tra trước.
- Độ mượt (Chrome headless, 1920x1080): chuyển trang, cuộn Library, cuộn Watch, mở menu chất lượng: 4 khung trễ,
  giao diện cũ đo cùng cách 6-7 khung.
- pytest 162 bài cho các script tạo hình; check.sh g10 trên dev VM.

Chưa thử: iPhone và Android thật; bản xem trước của nhánh trên Vercel cần đăng nhập nhóm Vercel nên chỉ kiểm tra
bằng máy chủ thử trên máy.

## Logo ngôi sao · iloriNox · 2026-12-18

Nhóm góp ý sau khi xem giao diện truyện tranh: bỏ dòng "Live and recorded video" cạnh logo, kéo chữ 4Stream lại gần
biểu tượng, và đổi logo theo bản phác tay (ngôi sao bốn cánh có vòng quỹ đạo và các chấm nhỏ), viền vàng kim óng
ánh, lõi sáng lấp lánh.

- Logo mới là ngôi sao bốn cánh viền vàng kim (gradient kim loại), lõi trắng sáng tỏa ra vàng nhạt, một vòng quỹ
  đạo vàng lượn qua trước thân sao và vòng sau mờ hơn, sáu chấm vàng quanh sao.
- Hai bản: `img/logo.svg` (thanh trên của trang con, trang quản trị, favicon) có nét mực viền ngoài để nổi trên nền
  giấy; `img/home/mark.svg` (bìa) không có nét mực mà có quầng sáng vàng mờ trên nền đêm.
- Bỏ dòng "Live and recorded video" ở bìa. Ô logo nay vuông, khoảng cách tới chữ 4Stream còn 6 px ở thanh trên và
  khoảng nửa đơn vị bìa ở trang chủ (trước đây ô logo cũ rộng hơn hình nên chữ trông xa).
- Logo tạo bằng script `logo.py` trong thư mục thiết kế (`Design/3-Storybook/_src/`).

## Trang con vẽ tranh toàn trang, bản thử ở Library · iloriNox · 2026-12-18

Nhóm giải thích "sketch" là tranh hoạt hình vẽ tay hoàn chỉnh (tô màu, nhiều lớp), và muốn tô cả trang con bằng màu
nước như bìa, không chỉ một dải tranh. Làm thử ở Library trước để nhóm xem.

- Library có nền là một bức tranh màu nước kín cả màn hình (`img/scene/library.webp`, 1920x1080, khoảng 140 KB):
  trời bình minh tím nhạt chuyển hồng vàng, mây vẽ thành khối, mặt trời mọc sau thành phố xa, hồ phản chiếu có gợn
  sóng, hai cung điện của bìa vẽ lại bằng màu ban ngày (tường tím oải hương, mái vàng), cồn cát ở chân trang.
- Tranh nằm ở lớp cố định phía sau (`body[data-scene]::before`), nên khi cuộn chỉ nội dung chạy; đo trên Chrome
  headless cuộn Library không có khung trễ.
- Chữ nằm trên các mảnh giấy da màu nước (`img/wash/patch-parchment.webp`): đầu trang, chú thích dưới mỗi video và
  chân trang. Mọi chữ đạt tương phản tối thiểu 4,5:1 với phần tranh phía sau.
- Muốn bật tranh cho trang khác: thêm `data-scene="<tên>"` vào `<body>` và một dòng `--scene` trong `css/app.css`.
  Tranh tạo bằng script `scene.py` trong thư mục thiết kế (`Design/3-Storybook/_src/`).

## Cả web nền đêm, vật thể vẽ tay theo từng trang · iloriNox · 2026-12-18

Nhóm xem bản thử Library nền bình minh và không ưng: web chỉ làm về đêm (nền tối, huyền bí Ả Rập), tranh còn sơ
sài, chữ đặt trên mảnh giấy da trông rời rạc. Trang chủ là chuẩn thẩm mỹ cho mọi trang. Bỏ bản thử bình minh
(`img/scene/`, mảnh giấy da) và làm lại như sau.

- Mọi trang con dùng nền của trang chủ: trời đêm màu nước `img/home/sky.webp` và sao `img/home/stars.svg`, đặt ở lớp
  cố định `body::before`, phủ thêm một lớp đêm mờ dần xuống dưới để chữ luôn rõ. Chữ màu kem, chữ phụ tím nhạt.
- Bộ màu trong `css/app.css` đổi sang đêm: `--paper` là nền tối, `--ink` là chữ kem, `--gold` và `--glow` giữ nguyên,
  thêm `--plum` (nền nút chính). Khung vẽ tay (`img/ink/*.svg`) vẽ lại bằng nét vàng kim. Nền bảng, ô số liệu và tab
  là màu nước tối (`img/wash/tile-*.webp`). Nút chính nền tím thẫm viền vàng; nút đang chọn tô vàng kim.
- Logo ở thanh trên dùng bản sao đêm (có quầng sáng). Hình chương của Studio, Dashboard, 404 vẽ lại bằng nét vàng.
- Library: rương kho báu đầy vàng, vương miện, cốc vàng, đá quý và chuỗi ngọc trai (`img/treasure/chest.webp`), thảm
  thần bay lượn phía trên, đồng tiền vàng lơ lửng quanh rương và ở các góc khung trang; mỗi đồng tiền lóe sáng
  khoảng 5 giây một lần (`img/treasure/coin.webp`, `glint.svg`).
- History: quyển sổ phép trang tím thẳm, chữ và biểu tượng vàng kim, mép trang mạ vàng (`img/treasure/tome.webp`),
  quầng sáng phía sau và tia lấp lánh vàng, tím bay lên từ trang sách.
- Watch: mười hai ngọn đèn trời phát sáng vàng ấm trôi chậm từ dưới lên sau nội dung, mỗi ngọn một cỡ, một tốc độ
  (`img/treasure/lantern.webp`). Trên điện thoại còn sáu ngọn. Máy bật giảm chuyển động thì không hiện đèn.
- Khung video nhỏ (thẻ trong Library, History, Up next; không phải trình phát chính): rê chuột hoặc Tab tới thì cây
  đèn thần hiện ra ở góc trái dưới trong làn khói xanh tím, thổi một hơi khói lên video rồi khung video sáng viền
  vàng, quầng tím (`img/treasure/genie-lamp.webp`, `mist.webp`). Không hiện trên máy không có chuột và màn hình hẹp.
- Nút, chip và link trên thanh trên: rê chuột hoặc Tab tới thì vài ngôi sao nhỏ thưa lấp lánh quanh mép nút.
- Mọi chuyển động chỉ đổi opacity và transform; đo trên Chrome headless: chuyển trang, cuộn Library, cuộn Watch, mở
  menu chất lượng có 3 khung trễ (trước đó 4).
- Hình vẽ tạo bằng script `treasure.py` trong thư mục thiết kế (`Design/3-Storybook/_src/`).
- Đã kiểm tra: 8 trang, 8 cỡ màn hình, Chromium và WebKit: chữ tương phản tối thiểu 4,5:1 với nền đêm, không cuộn
  ngang, không gì đè lên nét khung trang; nét khung vàng liền ở các tỉ lệ màn hình.

## Đêm, vòng 2: theo góp ý và bản phác của nhóm · iloriNox · 2026-12-19

Nhóm góp ý sau khi xem bản đêm đầu tiên, kèm ảnh mẫu (đèn thần, thảm thần, hang kho báu) và bản phác
`Project 3/draft/lamp_buttons_additions.pdf`. Trang chủ vẫn là chuẩn thẩm mỹ cho mọi trang.

- Logo giữ nguyên; sáu chấm sao quanh logo nhấp nháy, mỗi chấm một nhịp (hoạt ảnh SMIL trong `img/logo.svg` và
  `img/home/mark.svg`, không cần CSS trong SVG).
- Bấm nút Mặt Trời LIVE ở trang chủ: vật thể chính của hiệu ứng là ngôi sao của logo (`.fade__body` dùng
  `img/home/mark.svg`), vẫn có quầng tím, tia sáng, bụi sao và tia lấp lánh.
- Sửa chữ chìm ở trang xem: hộp "Channel main is not live yet", các mục trong menu chất lượng và vòng chờ tải nay
  màu kem trên nền tối; hộp báo viền vàng.
- Khung chat không còn chạy theo khi cuộn: đứng yên và cao đúng bằng khung video (`.watch-grid` là container,
  chiều cao `.side` tính theo bề rộng cột video, tỉ lệ 16:9).
- Mọi chuyển trang (tờ giấy lật, màn mở trang) dùng nền đêm viền vàng như khi về trang chủ, không còn nền trắng.
- Thanh điều hướng: nút Home đổi thành nút Live (`watch.html?c=main`); về trang chủ bằng logo 4Stream.
- Nền trời các trang con sáng hơn khoảng 15% và có bụi sao lấp lánh: `js/dust.js` chèn `div.dust` với 40 hạt (tia
  sáng, sao bốn cánh, chấm vàng), mỗi hạt nhấp nháy theo nhịp 4,2 đến 5,8 giây, lệch pha nhau.
- Đèn trời: quầng sáng ấm lập lòe theo cùng nhịp với cửa sổ ở trang chủ, kèm vài hạt bụi vàng bay lên quanh đèn.
- Nền màu nước của các khung (live chat, playback stats, uploads, bảng, ô trống) vẽ lại đều và mịn, thêm chiều sâu
  (sáng nhẹ phía trên, tối dần phía dưới, mép trong tối).
- Vẽ lại theo ảnh mẫu, phong cách hoạt hình 2D vẽ tay như trang chủ: rương kho báu gỗ đai vàng đầy vàng và đá quý,
  thảm thần xanh tím viền vàng có tua, đèn thần vàng chạm hoa văn có nắp tầng, dây xích và đá quý, đồng xu vàng có
  độ dày, bóng sáng và viền hạt (`_src/trove.py`). Số đồng xu ở Library từ 9 lên 11.
- Rê chuột vào khung video nhỏ (theo bản phác): cây đèn thần vàng hiện ra trong làn sương xanh mờ, quanh đèn có bụi
  sao lấp lánh; bỏ luồng khói phun lên video; khung video sáng viền vàng.
- Nút bấm (theo bản phác): rê chuột thì bụi sao hiện dần quanh mép nút rồi nhấp nháy.

## Đêm, vòng 3: remaster các trang con theo trang chủ · iloriNox · 2026-12-19

- Sửa: bụi sao trên nút giờ lặp rõ khi giữ chuột (hiện dần, nhấp nháy, tắt hẳn rồi hiện lại, hai cụm sao lệch pha).
- Sửa: chữ 4Stream ở thanh trên các trang con cùng màu với trang chủ (số 4 vàng kim, "Stream" vàng nhạt, đậm 700).
- Thành phố đêm phía sau mọi trang con (`js/city.js` chèn `div.city`): hai cung điện của trang chủ có cửa sổ sáng
  lập lòe đúng chỗ (dùng chính bảng tọa độ đèn của trang chủ), thành phố xa, hồ có hai lớp sóng gợn trôi và vệt
  sáng, cồn cát, hai sao băng thỉnh thoảng vụt qua. Trên điện thoại dùng bản cung điện nét đậm.
- Bên trong khung trang tối dịu (gradient đêm) để tranh phía sau mờ đi và chữ luôn rõ; chân trang có dải đêm mờ.
- Studio: đèn thần lớn chạm hoa văn, khói phép xanh cuộn lên từ vòi đèn, tia lấp lánh bay lên.
- Dashboard và trang quản trị: la bàn sao bằng đồng (mặt bản đồ sao xanh đêm), vòng hoa văn quay chậm 80 giây một
  vòng, kim chỉ quay ngược 28 giây một vòng.
- 404: trang sách rời trôi lơ lửng.
- Hình vẽ mới trong `_src/trove.py` (đèn lớn, ba lớp la bàn sao).
- Máy bật giảm chuyển động thì mọi thứ đứng yên (bụi sao, sao băng, đèn trời ẩn).- Hiệu ứng khi bấm nút Mặt Trời LIVE: bỏ vật thể ngôi sao và vòng sáng viền cứng; thay bằng một luồng ánh sáng
  mềm tỏa ra từ mặt trời (lõi trắng ấm chuyển vàng rồi tím, tia sáng rất nhạt không đều xoay chậm, mép mờ dần),
  vẫn giữ bụi sao và tia lấp lánh. Lớp này là `.fade--star.is-lit::after` trong `css/star.css`, chạy cùng nhịp với
  các lớp khác nên trang xem tiếp tục đúng chỗ.
- Chân trang các trang con nằm trên một dải đêm trải hết bề ngang để chữ không chìm vào tranh thành phố.

## Đêm, vòng 4: chỉnh UX theo góp ý · iloriNox · 2026-12-19

- Về trang chủ (bấm logo, link Home, Back to the cover) luôn là màn đen mờ dần rồi tan ra, không lật trang
  (`fade.js`: kiểu `fade--dusk`, khóa `fade` có thêm `dusk`). Chuyển giữa các trang con vẫn lật trang nền đêm.
- Làn khói quanh đèn thần (thẻ video và Studio) màu tím đêm như nền trời, có kim tuyến vàng trắng lấp lánh.
- Studio: khói bốc ra từ đúng chóp vòi đèn rồi bay lên.
- Nút bấm: bụi sao chỉ nhấp nháy một lần mỗi lần rê chuột vào (rê ra rồi rê lại mới chạy lại), xuất hiện đồng
  thời và chia đều quanh nút (bốn góc và bốn cạnh).
- Trang chủ: cửa sổ ngôi sao giữa cung điện bên trái là lối vào bí mật tới trang quản trị (`a.egg` dẫn `/admin/`,
  tên cho trình đọc màn hình "Control room"); đèn ở cửa sổ đó sáng hơn các đèn khác và thở nhẹ, rê chuột thì nhịp
  nhanh hơn. Vùng chạm tối thiểu 44 px trên điện thoại.
- Library: thảm thần bay ngay trên hàng nút lọc (All, Live recordings, Uploads, Search), căn giữa, lơ lửng và uốn
  lượn tại chỗ, rơi bụi sao lấp lánh; rương châu báu căn giữa theo hàng với khối chữ Library bên phải.

## Đêm, vòng 5: bụi sao trên nút và thảm thần · iloriNox · 2026-12-19

- Nút bấm: mỗi lần rê chuột hoặc Tab vào, bụi sao hiện một lần duy nhất rồi tắt (không nháy lặp, kể cả khi giữ
  chuột). Còn 4 hạt (trước 8), đặt ngẫu nhiên quanh mép nút mỗi lần rê vào, cỡ hạt ngẫu nhiên, bốn cạnh được xáo
  để không dồn một phía (`js/sparkle.js` đặt biến `--k0x`…`--k3s`, gắn class `is-twinkle` để chạy lại hoạt ảnh).
- Library: thảm thần uốn lượn như làn sóng: ảnh thảm chia thành 32 dải dọc (`.cloth .w0`…`.w31`), mỗi dải nhấp
  nhô lệch pha 0,055 giây nên sóng chạy dọc tấm thảm; vẫn lơ lửng và rơi bụi sao.
- Rê chuột vào khung video nhỏ: bụi sao quanh đèn thần cũng chỉ hiện một lần rồi tắt (trước đây lặp mãi khi giữ chuột).

## Nâng giới hạn tải lên cho khách · iloriNox · 2026-12-20

Nhóm cần thử video 1440p khoảng 800 MB. Tải lên kiểu khách (không cần khóa) nâng từ 200 MB lên 4 GB mỗi file và từ
1 GB lên 4 GB mỗi trình duyệt, bằng giới hạn sẵn có của tải lên bằng khóa kênh và của nginx (`client_max_body_size
4g`). Tổng của mọi khách giữ 10 GB để không làm đầy đĩa; máy chủ vẫn từ chối khi đĩa trống ít hơn ba lần cỡ file.
Thang chuyển mã có sẵn mức 1440p nên video 1440p ra đủ các mức 1440p đến 144p. check.sh g10 kiểm tra file quá 4 GB
bị trả 413.
- Sửa lỗi 408 khi tải file lớn: Node 24 mặc định ngắt mọi yêu cầu quá 5 phút (requestTimeout 300 giây); server/main.js đặt server.requestTimeout = 0. Nginx vẫn ngắt kết nối ngừng gửi quá 60 giây. Thử trên dev VM: tải lên chậm 350 giây thành công.

## Thanh tua, nhãn chất lượng, Screen + camera, xem qua SRT · iloriNox · 2026-12-21

- Thanh tua VOD có dải xám nhạt cho phần đã tải trước (biến `--played`, `--loaded` trên `#seek`, cập nhật theo
  sự kiện progress của video).
- Menu chất lượng: chip Auto chỉ ghi mức đang chạy trong ngoặc khi đang ở Auto, ví dụ "Auto (720p)"; chọn một mức
  cố định thì chip chỉ còn chữ "Auto".
- Studio → This browser có nguồn **Screen + camera**: web/js/mix.js vẽ màn hình lên canvas 1280x720, camera ở góc
  dưới bên phải (336x189, viền vàng), trộn tiếng mic và tiếng màn hình bằng Web Audio, MediaRecorder ghi luồng của
  canvas. Nhịp vẽ 30 lần mỗi giây lấy từ một worker (web/js/beat.js) nên chuyển sang tab khác vẫn không đứng hình.
  Khi đang live có hai nút Turn camera off/on và Stop sharing screen/Share screen; tắt cả hai thì khung "Be right
  back". Bấm Stop sharing trên thanh của trình duyệt chỉ tắt nguồn màn hình. Đổi nguồn không ngắt luồng gửi lên.
- Xem qua SRT: server/srt.js mở thêm một FFmpeg cho mỗi kênh đang live, đọc rtmp://127.0.0.1/live/<kênh>, chép
  nguyên luồng (-c copy) ra MPEG-TS trên cổng nghe UDP bằng cổng phát + 100 (ví dụ kênh phát ở 9002 thì xem ở 9102, tùy
  cấu hình), không passphrase vì luồng xem vốn công khai như HLS. Người xem ngắt thì 1 giây sau cổng mở lại; kênh
  dừng thì relay tắt. /api/stats có trường srtPort của từng luồng. Trang xem kênh có nút SRT mở hộp thoại link và
  hướng dẫn VLC, ffplay.
- Giới hạn: FFmpeg chỉ nhận một người xem SRT mỗi kênh mỗi lúc. Relay nối RTMP ngay khi kênh lên sóng nên giây đầu
  người xem có thể thấy bên nhận bỏ vài gói đến muộn (RCV-DROPPED) rồi chạy theo thời gian thực.
- Azure phải mở thêm 9100–9102/UDP trong NSG thì người xem ngoài mạng mới nối được.
- Tải lên bằng khóa kênh trong Studio nâng từ 2 GB lên 4 GB (server/studio.js và trang), bằng tải lên kiểu khách.
- check.sh g8 thêm "SRT watch relay": khi kênh test đang phát thử, ffprobe đọc được luồng video qua cổng xem SRT.
  g10 trên dev VM: 87/87.

## Xem SRT ngay trên web, camera điện thoại · iloriNox · 2026-12-25

- Nút SRT trên trang xem giờ phát ngay trong trang. server/srtws.js giữ cho mỗi kênh đang live hai FFmpeg: một bên
  phát SRT ở 127.0.0.1 (cổng phát + 200), một bên nhận SRT đó và xuất FLV; Node tách từng gói FLV, giữ sẵn nhóm hình
  mới nhất rồi gửi cho mọi người xem qua WebSocket /api/srt?c=<kênh>. web/js/srt.js nhận gói, rtmp-player.js phát
  bằng MSE. Trình duyệt không nói được SRT nên chặng cuối là WebSocket. Trễ đo trên dev VM khoảng 1,4 giây.
- Link SRT cho VLC chuyển vào Share → Watch in VLC over SRT, vẫn mỗi kênh một người xem VLC. Không cần mở thêm cổng.
- Phần dùng chung của WebSocket nằm ở server/ws.js (rtmpws.js và srtws.js cùng dùng).
- Studio → Phone camera có thêm mã QR mở Studio trên điện thoại với khóa nằm sau dấu # (không gửi lên máy chủ web,
  trang xóa khỏi thanh địa chỉ ngay khi đọc). Trên điện thoại chỉ còn Front camera và Back camera, mặc định camera sau,
  màn hình không tự tắt khi đang live (Wake Lock).
- Xoay điện thoại khi đang live không làm méo hình: gói đầu gửi kèm size, server/ingest.js giữ khung đó và thêm viền đen.
- check.sh g8 thêm hai kiểm tra SRT trên web. Đường camera điện thoại đã thử bằng trang giả lập điện thoại, chưa thử
  trên máy thật.
