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
