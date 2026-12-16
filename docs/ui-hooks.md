# Các id giao diện mà JavaScript đang dùng

Dùng khi làm lại giao diện: được đổi bố cục, class và CSS thoải mái, nhưng phải giữ các id dưới đây (hoặc sửa
cùng lúc trong file JS ghi bên cạnh). Danh sách lấy từ các lệnh `$('id')`, `getElementById` và `querySelector`
tại commit G9.8.

Kiểm tra sau khi sửa: `bash scripts/check.sh g10`, rồi mở từng trang xem Console không có lỗi.

## Mọi trang

| File JS | id / bộ chọn |
|---|---|
| theme.js | theme (nút đổi sáng/tối) |
| ui.js | .toast, use (icon SVG dạng `<use>`) |
| health.js | main |

## Trang chủ (index.html → home.js, sky.js)

backdrop, continue-list, continue-row, hero-play, kicker, live-empty, live-list, recent-empty, recent-list, sky,
window, window-empty, window-img, window-live, window-meta, window-title

### Opening intro (index.html → intro.js, intro.css)

- `#intro` (lớp phủ toàn màn hình, chứa `canvas` WebGL2) và nút `.intro-skip`. Markup và
  `<script src="js/intro.js">` đặt ngay đầu `<body>`, không `defer`, để intro.js gỡ lớp phủ trước khi trang hiện ra
  nếu không cần chạy.
- Chạy một lần mỗi phiên trình duyệt (`sessionStorage` khóa `4s-intro`). Thêm `?intro` vào địa chỉ để xem lại.
  Không chạy khi máy bật giảm chuyển động hoặc trình duyệt không có WebGL2.
- Khi đang chạy, `<html>` có class `intro-on` (khóa cuộn trang) và `intro-hold` (dừng mọi animation CSS của trang
  bên dưới; sky.js vẽ sao một lần rồi chờ). Cả hai bỏ khi intro tắt. Class `intro-seen` ở lại tới khi rời trang và
  tắt hiệu ứng `.reveal`, vì intro đã là màn mở đầu. Bấm vào màn hình, nhấn phím bất kỳ hoặc nút Skip intro để bỏ qua.
- Trước giây 0 có một đoạn đen ngắn (thường 0,5 giây, tối đa khoảng 1,5 giây): shader biên dịch song song, nền trời
  và đồi cát vẽ sẵn một lần vào texture, chữ 4Stream dựng xong, trang bên dưới tải và vẽ xong (lớp phủ để 0.999 để
  trình duyệt vẽ trang dưới mà mắt không thấy). Đồng hồ intro chỉ bắt đầu sau đó, nên các việc nặng không làm khựng
  hình. Trang mới mà có animation hoặc canvas chạy liên tục thì cũng nên dừng khi `<html>` có `intro-hold`.
- Chữ 4Stream dùng font Cinzel 600 tự host ở `fonts/cinzel-600-latin.woff2` (CSP chỉ cho `font-src 'self'`).

## Trang xem (watch.html → watch.js, controls.js, chat.js, share.js, chart.js)

- watch.js: video, player, title, meta, status, viewers, viewers-n, rec (huy hiệu REC), quality, quality-btn,
  q-label, mode, mode-hint, netsim, netsim-hint, metrics, readout, chart, key-bitrate, key-buffer, key-estimate,
  log, csv, side, switch-side, theater, next, upnext, resume, resume-title, main; bộ chọn `.panel-switch .chip`,
  `[data-value="-1"]` (mục Auto trong menu chất lượng).
- controls.js: big-play, play, seek, time, mute, unmute, volume, quality-btn, quality-menu, pip, full, spinner,
  notice, notice-text.
- chat.js: chat, chat-form, chat-name, chat-text, chat-state, messages; mỗi tin là `li[data-id]`, tên chủ kênh
  là `strong.owner`.
- share.js: share, share-dialog, share-url, copy-url, native-share, qr, qr-btn, rtmp-url, copy-rtmp.

Lưu ý khi làm lại: `#chat-state` đang nằm cùng hàng với tiêu đề `#chat-title` ("Live chat"); thông báo dài
(ví dụ lý do bị cấm chat) ép tiêu đề xuống dòng. Nên tách `#chat-state` ra một dòng riêng dưới ô nhập.

## Studio (studio.html → studio.js, camera.js, obs.js, share.js)

- Mở khóa và chung: studio, lock, unlock, unlock-form, key, show-key, copy-key, channel-name, live-state,
  watch-link, watch-url, watch-qr, copy-watch, viewer-line, tour, tour-done; tab là `[role="tab"]`.
- Thông số live: t-state, t-time, t-viewers, t-bitrate, t-picture.
- Cách phát: `input[name="way"]` (OBS / camera), `input[name="proto"]` (rtmp, rtmps, srt), proto-hint,
  copy-server, larix-qr (QR chứa khóa, không chụp màn hình).
- obs.js: obs-form, obs-server, obs-port, obs-key, obs-pass, obs-connect, obs-start, obs-stop.
- camera.js: cam-form, `input[name="source"]`, preview, preview-empty, preview-text, go, stop, on-air, cam-msg,
  s-bytes, s-chunks, s-net, s-time.
- Ghi hình: rec-auto, rec-start, rec-stop, rec-state, rec-badge.
- Video: upload-form, upload-file, upload-send, upload-bar, video-list. Địa chỉ có `#videos` thì mở sẵn tab này.
- Restream: dest-list (mỗi dòng có `data-dest`).
- Chat chủ kênh: owner-chat, owner-text, mod-list.

## Tải lên cho khách (upload.html → upload.js, videos.js)

- upload-form, upload-file, upload-send, upload-bar, upload-msg, usage, usage-bar, video-list.
- videos.js dùng chung với Studio: `sendFile` đọc upload-file, upload-send, upload-bar, upload-msg; `videoRow` vẽ
  một dòng trong video-list (Watch, Rename, Delete). Đổi id ở một trang thì đổi cả trang kia.

## Thư viện, lịch sử, dashboard

- library.js: videos, search, filter, count, empty. Nút upload-link trỏ tới `upload.html` (tải lên không cần khóa).
- history-page.js: list, empty, clear, confirm, `.card-body`.
- dashboard.js: cpu, mem, disk, rx, tx, relays, rows, empty, updated.
- clock.js (clock.html): t.

## Trang quản trị (admin/index.html → admin.js)

app, login, login-form, login-msg, password, logout, `.tabs`, cpu, mem, disk, disk-tile, disk-warn, rx, tx,
cpu-chart, cpu-read, bw-chart, bw-read, updated, live-rows, no-live, channel-rows, new-channel, add-channel,
srt-form, srt-channel, srt-port, srt-pass, srt-show, srt-latency, srt-url, rtmp-url, dest-list, ladder-form,
ladder-rows, add-level, preset, codec, vod-rows, upload-form, file, upload-bar, upload-msg, rename-dialog,
rename-input, qr-dialog, qr-box, qr-title, confirm, confirm-text, confirm-ok, password-form, pw-current,
pw-next, pw-again, log-file, log-level, log-follow, log-refresh, log-view.

## Quy tắc khi làm lại

- Không thêm `<script>` nội tuyến hay thuộc tính `style=""` trong HTML: CSP chỉ cho
  `script-src 'self'` và `style-src 'self'`.
- Text hiển thị vẫn bằng tiếng Anh; nút chỉ có icon phải có `aria-label`.
- Không hiện khóa kênh, passphrase SRT hay QR Larix khi chưa bấm Hiện.
