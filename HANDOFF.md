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
