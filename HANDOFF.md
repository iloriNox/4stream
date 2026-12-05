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

## G0 · Chuẩn bị · <người làm> · <ngày>
Đã làm: tạo repo streamhub (public), khung thư mục theo Phần 4, .gitignore, HANDOFF.md, scripts/check.sh.
check.sh: G0 không có kiểm tra trên VM.
Minh chứng: evidence/g0/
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
- web/js/abr.js: hai EWMA (3 giây, 9 giây), ước lượng = min; chọn mức cao nhất có BANDWIDTH ≤ 0,8 × ước lượng; giảm ngay, đệm dưới 2 giây xuống thấp nhất; tăng mỗi lần một bậc, chỉ khi đệm ≥ 4 giây, đã qua 10 giây từ lần giảm và đã đo được ít nhất một segment ở mức hiện tại.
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
