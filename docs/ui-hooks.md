# Các id giao diện mà JavaScript đang dùng

Dùng khi làm lại giao diện: được đổi bố cục, class và CSS thoải mái, nhưng phải giữ các id dưới đây (hoặc sửa
cùng lúc trong file JS ghi bên cạnh). Danh sách lấy từ các lệnh `$('id')`, `getElementById` và `querySelector`
tại commit G9.8.

Kiểm tra sau khi sửa: `bash scripts/check.sh g10`, rồi mở từng trang xem Console không có lỗi.

## Mọi trang

| File JS | id / bộ chọn |
|---|---|
| night.js | không dùng id; chèn `div.night` (các đốm sáng lấp lánh) vào đầu body |
| ui.js | .toast, use (icon SVG dạng `<use>`) |
| health.js | main |
| fade.js | không dùng id; bắt click vào thẻ `a` (listener trên window), chèn `div.fade` vào `<html>`: `fade--plain` (chuyển trang thường), `fade--dawn` (mở trang), `fade--star` (chỉ link có `data-fade="star"`); bên trong là màn đêm `.fade__veil`, riêng `fade--star` có thêm các lớp của ngôi sao (`.fade__mist`, `.fade__ring`, `.fade__halo`, `.fade__dust`, `.fade__body`, `.fade__ray`, `.fade__orbit` với `.fade__glint`, `.fade__core`, `.fade__flare`, `.fade__spark`); đọc `[data-fade-spot]` trong link để đặt tâm ngôi sao; class `is-out`, `is-lit`, `is-open` trên div đó, class `is-fading` trên `<html>`, đọc class `is-warming` trên `<html>`, sessionStorage `fade` |

Hiệu ứng chuyển trang (css/fade.css, js/fade.js) có ở index, library, history, watch, studio, dashboard, 404 và
admin; không có ở broadcast.html, clock.html (trang cho OBS) và upload.html (chỉ chuyển về Library). css/star.css
(các lớp và ảnh của ngôi sao) chỉ nạp ở index.html và watch.html.

- Hai dòng nằm trong `<head>`, ngay sau file CSS chính của trang; ở index và watch có thêm dòng star.css ngay sau
  fade.css. fade.js là script thường (không `defer`, không `async`) để phủ màn đen trước khi trang mới vẽ khung đầu;
  đừng chuyển nó xuống cuối body.
- Click vào link sang trang khác cùng web: thêm `div.fade.fade--plain.is-out` (chỉ có màn đen, phủ dần trong 0,36
  giây), lưu thời điểm bấm vào sessionStorage `fade`, 0,36 giây sau mới đổi trang. Trang mới đọc khóa đó và giữ màn
  đen tới khi trang sẵn sàng (có font, chạy đều 6 khung liền, `<html>` không còn `is-warming`; muộn nhất 1,5 giây),
  rồi div nhận `is-open` (màn đen tan trong 0,6 giây) và bị xóa sau 0,7 giây.
- Link có `data-fade="star"` (hiện chỉ có nút Mặt Trời LIVE ở trang chủ): thêm `div.fade.fade--star.is-out.is-lit`
  (màn đen phủ dần trong 0,56 giây cùng ngôi sao). Tâm ngôi sao là tâm phần tử `[data-fade-spot]` bên trong link (đĩa
  Mặt Trời `.orb__disc`); không có thì ở giữa màn hình. Khóa `fade` lưu thêm cỡ màn hình, hạt giống ngẫu nhiên và tâm
  ngôi sao; 0,56 giây sau mới đổi trang. Trang mới dựng lại đúng ngôi sao ở đúng chỗ và cho nó chạy tiếp từ chỗ trang
  cũ dừng (chỉ đặt `currentTime` một lần, không đặt lại ở khung sau). Khi ngôi sao chạy được 1,05 giây và trang đã
  sẵn sàng (muộn nhất 2 giây), div nhận `is-open` (màn đen tan trong 0,9 giây); div bị xóa khi ngôi sao tắt (2 giây).
- Muốn link khác cũng có ngôi sao: gắn `data-fade="star"` vào thẻ `a`, `data-fade-spot` vào phần tử làm tâm, và nạp
  css/star.css ở trang đến (thiếu file này thì trang đến chỉ còn màn đen).
- Bỏ qua: link `target` khác `_self`, link có `download`, Ctrl/Shift/Alt/Cmd-click, link ra ngoài web, link file
  (tên có đuôi khác `.html`), link về chính trang đang xem, máy bật giảm chuyển động. Click đã bị
  `preventDefault()` cũng bị bỏ qua, nên JS nào tự xử lý click trên link thì gọi `preventDefault()` là đủ.
- Đổi trang bị hủy hoặc quá 5 giây chưa xong: màn đen tự tan và khóa `fade` bị xóa. Khóa cũ quá 4 giây hoặc hỏng thì
  trang mới chạy như lúc mở trang.
- `is-fading` (chỉ gắn khi trang có thanh cuộn) làm thanh cuộn trong suốt lúc đang chuyển.
- Mở trang (tải mới, gõ địa chỉ, F5): không có khóa `fade` thì fade.js chèn `div.fade.fade--dawn` (chỉ có màn đêm).
  Khi trang có font, chạy đều 6 khung liền và `<html>` không còn class `is-warming` (muộn nhất 2,6 giây), div nhận
  `is-open` (màn đêm tan trong 0,9 giây) và bị xóa sau 1 giây. Không chạy khi quay lại bằng Back, khi tab đang ẩn và
  khi máy bật giảm chuyển động. Trang nào có bước khởi động nặng thì gắn `is-warming` lên `<html>` trong lúc đó (như
  home.js) để màn đêm chờ, trang hiện ra không bị khựng.
- Ngôi sao: cạnh vùng ngôi sao là căn bậc hai của 35% diện tích màn hình (biến `--size`), tâm ở `--ox`, `--oy`. Mọi
  lớp chỉ đổi opacity, scale, rotate, translate để chạy trên compositor; đừng thêm filter hay gradient CSS vào đây.

## Trang chủ (index.html → home.js, css/home.css)

Trang chủ một màn hình, không cuộn: ba nút tròn LIVE (`watch.html?c=main`), Library, History và logo 4Stream.
home.js không dùng id, chỉ dùng class: `.orb__sparks`, `.palace`, `.sky`, `.sky__field`, `.wind`, `.gale`
(animation đầu tiên của nó là đồng hồ 10 giây), `.lake` và `canvas.water` bên trong, `.orb--live` (và `video`
bên trong; link này có `data-fade="star"`, đĩa `.orb__disc` của nó có `data-fade-spot`), `.orb__label`, `.brand`,
`.motion` (nút Pause animation).

- Hình nền (cung điện, đồi cát, mặt nước, sương) là SVG/WebP trong `img/home/`, tạo bằng script `build.py` trong
  thư mục thiết kế của nhóm (`Design/2-Trang-chu/_src/`, ngoài repo); muốn sửa hình thì sửa script đó rồi chép
  lại, đừng sửa tay file SVG.
- Clip trong nút LIVE: `media/live-preview.mp4` (vuông, khoảng 10 giây, không tiếng). Đây là clip tạm cắt từ video
  Sample; thay file cùng tên là đủ.
- Mặt nước động vẽ bằng WebGL2 trong worker `js/water.js` (canvas `.water` chuyển sang OffscreenCanvas, không
  chiếm luồng chính). home.js gửi cho worker kích thước canvas và thời điểm của đồng hồ 10 giây (chạy, dừng, tab
  ẩn). Khi worker vẽ xong khung đầu, `.lake` nhận class `is-live` và canvas hiện lên thay cho `.tide`.
- Khi tab ẩn (kể cả lúc đang rời trang), home.js không đọc `getAnimations()` mà gửi thời điểm gió đã lưu: đọc lúc
  đó ép trình duyệt tính lại style khoảng 80 ms và làm chậm chuyển trang.
- `.tide` (ảnh tĩnh `img/home/tide.svg`) là mặt nước dự phòng: hiện khi máy bật giảm chuyển động hoặc trình duyệt
  không có OffscreenCanvas và WebGL2 (ví dụ Safari cũ). Sửa mặt nước động thì giữ đủ hai lớp này.
- Mọi chuyển động khác là CSS (opacity, transform) chạy trên compositor; có nhịp 10 giây chung cho gió, sao và
  mặt nước. Không thêm vòng lặp requestAnimationFrame trên luồng chính hay animation `filter`, vì trang phải giữ
  120 fps.

## Trang xem (watch.html → watch.js, controls.js, chat.js, share.js, chart.js)

- watch.js: video, player, title, meta, status, viewers, viewers-n, rec (huy hiệu REC), quality, quality-btn,
  q-label, mode, mode-hint, netsim, netsim-hint, metrics, readout, chart, key-bitrate, key-buffer, key-estimate,
  log, csv, side, switch-side, theater, next, upnext, resume, resume-title, main; bộ chọn `.panel-switch .chip`,
  `[data-value="-1"]` (mục Auto trong menu chất lượng).
- controls.js: big-play, play, seek, time (bên trong là time-now và time-dur), mute, unmute, volume, quality-btn,
  quality-menu, pip, full, spinner, notice, notice-text. quality-menu là thẻ `<dialog>` (tiêu đề quality-title, nút
  đóng `.menu-close`); chỗ trống phía trên nút tính từ mép dưới thanh `.top` hoặc mép trên trình phát (chỗ nào thấp
  hơn); không đủ chỗ thì menu có class `sheet` và mở bằng showModal.
- `.tools` bọc nút qr-btn và pip: trên máy tính nó không tạo hộp (`display: contents`), trên màn ≤ 520 px nó đưa hai
  nút lên góc trên bên phải khung video. Màn ≤ 359 px ẩn time-dur (chỉ còn thời điểm đang xem).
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

## Tải lên cho khách (library.html, mục Uploads → library.js, guest.js, videos.js)

- upload-panel (chỉ hiện ở mục Uploads), uploads-title, upload-pick (nút mở hộp chọn file), upload-file (ô file ẩn,
  chọn xong là gửi), use-count, count-bar, use-bytes, bytes-bar (hai thanh hạn mức; `data-full` khi đầy),
  upload-lock (lý do nút đang khóa), upload-msg, mine (thẻ video của trình duyệt này ở mọi trạng thái; mỗi `li` có
  `data-id`, thẻ đang gửi có `data-id=""`), mine-empty, others (tiêu đề Other uploads).
- Địa chỉ `#uploads` mở sẵn mục Uploads, `#live` mở Live recordings; bấm chip thì địa chỉ đổi theo. upload.html chỉ
  còn chuyển về `library.html#uploads` cho link cũ.
- guest.js: `guest` (mã khách trong localStorage `4s-guest`) và `api(path)` gọi `/api/guest/*` kèm `X-Guest-Id`.
- videos.js dùng chung với Studio: `postFile` (gửi file bằng XHR, báo phần trăm, hủy bằng `xhr.abort()`), `sendFile`
  (form của Studio: upload-file, upload-send, upload-bar, upload-msg), `renameVideo`, `removeVideo`, `videoRow` (một
  dòng trong video-list của Studio). Đổi id ở form Studio thì sửa cả sendFile.

## Thư viện, lịch sử, dashboard

- library.js: videos, search, filter (chip có `data-value`: rỗng, live, upload), count, empty, empty-title,
  empty-text, cùng các id tải lên ở trên.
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
- Trang mới: thêm `css/fade.css` và `js/fade.js` vào `<head>` như các trang khác để có hiệu ứng chuyển trang.
- Text hiển thị vẫn bằng tiếng Anh; nút chỉ có icon phải có `aria-label`.
- Chỉ còn giao diện tối (đêm sa mạc, vàng kim). Màu lấy từ biến trong `css/app.css` (`--gold`, `--surface`,
  `--line`...), không viết mã màu trực tiếp trong trang con.
- Không hiện khóa kênh, passphrase SRT hay QR Larix khi chưa bấm Hiện.
