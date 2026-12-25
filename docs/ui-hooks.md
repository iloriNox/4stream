# Các id giao diện mà JavaScript đang dùng

Dùng khi làm lại giao diện: được đổi bố cục, class và CSS thoải mái, nhưng phải giữ các id dưới đây (hoặc sửa
cùng lúc trong file JS ghi bên cạnh). Danh sách lấy từ các lệnh `$('id')`, `getElementById` và `querySelector`
tại commit G9.8, cập nhật cho giao diện truyện tranh (nhánh storybook, 2026-12-18).

Kiểm tra sau khi sửa: `bash scripts/check.sh g10`, rồi mở từng trang xem Console không có lỗi.

## Mọi trang

| File JS | id / bộ chọn |
|---|---|
| ui.js | .toast, use (icon SVG dạng `<use>`); hàm `card()` thêm `i.genie` (đèn thần khi rê chuột) vào mỗi `.thumb` |
| dust.js | không dùng id; chèn `div.dust` (bụi sao lấp lánh) vào đầu body |
| city.js | không dùng id; chèn `div.city` (thành phố đêm: cung điện, đèn cửa sổ, hồ, cồn cát, sao băng) vào đầu body |
| sparkle.js | không dùng id; khi rê chuột hoặc Tab vào `.btn`, `.chip`, `.icon-btn`, `.nav a` thì đặt biến `--k0x`…`--k3s` và gắn class `is-twinkle` (bụi sao một lần) |
| health.js | main |
| fade.js | không dùng id; bắt click vào thẻ `a` (listener trên window), chèn `div.fade` vào `<html>`: `fade--turn` (lật trang khi chuyển trang thường), `fade--dawn` (mở trang), `fade--star` (chỉ link có `data-fade="star"`), thêm `fade--night` khi trang đích hoặc trang đang mở là trang chủ; bên trong `fade--turn` là tờ giấy `.fade__leaf`, các kiểu khác là màn `.fade__veil`, riêng `fade--star` có thêm các lớp của ngôi sao (`.fade__mist`, `.fade__ring`, `.fade__halo`, `.fade__dust`, `.fade__body`, `.fade__ray`, `.fade__orbit` với `.fade__glint`, `.fade__core`, `.fade__flare`, `.fade__spark`); đọc `[data-fade-spot]` trong link để đặt tâm ngôi sao; class `is-out`, `is-lit`, `is-open`, `is-back` trên div đó, class `is-fading` và `is-dark` trên `<html>`, đọc class `is-warming` trên `<html>`, sessionStorage `fade` |

Hiệu ứng chuyển trang (css/fade.css, js/fade.js) có ở index, library, history, watch, studio, dashboard, 404 và
admin; không có ở broadcast.html, clock.html (trang cho OBS) và upload.html (chỉ chuyển về Library). css/star.css
(các lớp và ảnh của ngôi sao) chỉ nạp ở index.html và watch.html.

- Hai dòng nằm trong `<head>`, ngay sau file CSS chính của trang; ở index và watch có thêm dòng star.css ngay sau
  fade.css. fade.js là script thường (không `defer`, không `async`) để phủ màn đen trước khi trang mới vẽ khung đầu;
  đừng chuyển nó xuống cuối body.
- Click vào link sang trang khác cùng web: thêm `div.fade.fade--turn.is-out`, tờ giấy `.fade__leaf` lật vào che
  trang trong 0,4 giây (animation `turn-in`), lưu thời điểm bấm vào sessionStorage `fade`; hết animation (muộn nhất
  0,6 giây) mới đổi trang. Về trang chủ thì tờ giấy có màu đêm (`fade--night`, `is-back`) và `<html>` nhận `is-dark`
  để không lóe trắng. Trang mới đọc khóa đó, đặt lại tờ giấy đang che, chờ trang sẵn sàng (có font, chạy đều 6 khung
  liền, `<html>` không còn `is-warming`; muộn nhất 1,5 giây), rồi div nhận `is-open`: tờ giấy lật ra (`turn-out`,
  0,5 giây) và bị xóa khi animation xong.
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

Trang chủ là bìa sách: một màn hình, không cuộn, trời đêm vẽ màu nước, hai cung điện vẽ mực hai bên, ba huy chương
LIVE (Mặt Trời, `watch.html?c=main`), Library (Mặt Trăng), History (nhật thực) và logo 4Stream. home.js không dùng
id, chỉ dùng class và thuộc tính `data-`:

- `.palace` với `data-lamps` (mỗi đèn `x,y,rộng,cao,kiểu`, tính trên ảnh 840x1000, cách nhau bằng `;`): chèn
  `i.lamp` nhấp nháy chậm vào ô cửa sổ.
- `.orb__stars` với `data-count`, `data-pace`: chèn các vòng `i.orbit` và sao `i.spark` quay quanh huy chương.
- `.sky__field` với `data-stars` (mỗi sao `x,y,cỡ,số cánh` trên khung 1920x1080): chèn `i.star`; sao nằm sau
  `.orb__label` và `.title` bị ẩn.
- `.orb--live` và `video` bên trong (link có `data-fade="star"`, đĩa `.orb__disc` có `data-fade-spot`): rê chuột
  hoặc Tab tới thì clip phát, link nhận `is-playing`.
- `.motion` (nút Pause animation): đổi class `is-paused` trên `<html>` và `aria-pressed`.
- `a.egg` trong `.palace--left` (không do home.js tạo): lối bí mật tới `/admin/` đặt đúng cửa sổ ngôi sao, đèn sáng hơn.
- `is-warming` (và `is-priming` lúc làm nóng clip) trên `<html>` trong lúc khởi động, để fade.js chờ.

- Hình (trời, cung điện, đồi cát, mặt nước, huy chương, dải tên) là WebP/SVG trong `img/home/`, tạo bằng script
  Python trong thư mục thiết kế của nhóm (`Design/3-Storybook/_src/`: cover.py, palace.py, art.py, wash.py; ngoài
  repo). Muốn sửa hình thì sửa script rồi chép lại, đừng sửa tay file ảnh.
- Clip trong nút LIVE: `media/live-preview.mp4` (vuông, khoảng 10 giây, không tiếng); thay file cùng tên là đủ.
- Mọi chuyển động là CSS (opacity, transform) chạy trên compositor; không còn WebGL hay worker (đã bỏ `js/water.js`
  và mặt nước WebGL cũ, mặt nước nay là các gợn sóng vẽ mực). Không thêm vòng lặp requestAnimationFrame trên luồng
  chính hay animation `filter`, vì trang phải giữ 120 fps. Máy bật giảm chuyển động thì mọi thứ đứng yên.

## Trang xem (watch.html → watch.js, controls.js, chat.js, share.js, chart.js)

- watch.js: video, player, title, meta, status, viewers, viewers-n, rec (huy hiệu REC), quality, quality-btn,
  q-label, mode, mode-hint, netsim, netsim-hint, metrics, readout, chart, key-bitrate, key-buffer, key-estimate,
  log, csv, side, switch-side, next, upnext, resume, resume-title, main; bộ chọn `.panel-switch .chip`,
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
- Xem qua SRT (watch.js, chỉ trang kênh): link SRT trong `#mode` (`?p=srt`) phát ngay trong trang; link cho VLC nằm
  trong share-dialog: srt-box, srt-url, copy-srt.

Lưu ý khi làm lại: `#chat-state` đang nằm cùng hàng với tiêu đề `#chat-title` ("Live chat"); thông báo dài
(ví dụ lý do bị cấm chat) ép tiêu đề xuống dòng. Nên tách `#chat-state` ra một dòng riêng dưới ô nhập.

## Studio (studio.html → studio.js, camera.js, obs.js, share.js)

- Mở khóa và chung: studio, lock, unlock, unlock-form, key, show-key, copy-key, channel-name, live-state,
  watch-link, watch-url, watch-qr, copy-watch, viewer-line, tour, tour-done; tab là `[role="tab"]`.
- Thông số live: t-state, t-time, t-viewers, t-bitrate, t-picture.
- Cách phát: `input[name="way"]` (camera / obs / phone), `input[name="proto"]` (rtmp, rtmps, srt), proto-hint,
  copy-server, phone-qr và larix-qr (QR chứa khóa, không chụp màn hình). phone-qr mở `studio.html#key=<khóa>`; trang
  đọc khóa rồi xóa khỏi thanh địa chỉ.
- obs.js: obs-form, obs-server, obs-port, obs-key, obs-pass, obs-connect, obs-start, obs-stop.
- camera.js: cam-form, `input[name="source"]`, preview, preview-empty, preview-text, go, stop, on-air, cam-msg,
  s-bytes, s-chunks, s-net, s-time, cam-toggle, screen-toggle (chỉ hiện với nguồn Screen + camera).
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

## Trang trí theo trang (chỉ CSS, không có id)

- Library: `.hoard` trong `.chapter` (rương `.hoard__chest`, đồng tiền `.coin.c1`…`.c5`), thảm bay `.flyer` (32 dải `.cloth .w0`…`.w31`, bụi
  rơi `.fall`) trong `.filters`,
  `.drift` đầu `main` (đồng tiền `.c6`…`.c9`).
- History: `.tome` trong `.chapter` (sách `.tome__book`, tia lấp lánh `.spell.p1`…`.p8`, thêm `.v` là tia tím).
- Watch: `.lanterns` ngay đầu `<body>` (đèn trời `.lantern.l1`…`.l12`, mỗi đèn có một `b` là bụi vàng bay lên).
- Mọi trang con: `js/dust.js` (script `defer` trong `<head>`) chèn `div.dust` vào đầu `<body>`; không dùng id.
- Mọi thẻ video: `.genie` trong `.thumb`, hiện khi `a.card` được rê chuột hoặc Tab tới.
- Studio: `.genie-hero` trong `.chapter` (đèn, khói `.smoke.m1`…`.m3`, tia `.spell`).
- Dashboard và admin: `.astro` trong `.chapter` (`.astro__base`, vòng quay `.astro__rete`, kim `.astro__rule`).
- 404: hình trang sách `img.drifting` trôi lơ lửng.

## Quy tắc khi làm lại

- Không thêm `<script>` nội tuyến hay thuộc tính `style=""` trong HTML: CSP chỉ cho
  `script-src 'self'` và `style-src 'self'`.
- Trang mới: thêm `css/fade.css` và `js/fade.js` vào `<head>` như các trang khác để có hiệu ứng chuyển trang.
- Text hiển thị vẫn bằng tiếng Anh; nút chỉ có icon phải có `aria-label`.
- Giao diện truyện tranh đêm: mọi trang dùng nền trời đêm của trang chủ, nét vẽ vàng kim, màu là lớp màu nước. Màu lấy từ biến trong `css/app.css` (`--paper`, `--ink`, `--pencil`, `--violet`, `--ochre`,
  `--madder`, `--gold`, `--glow`...), không viết mã màu trực tiếp trong trang con. Vàng kim là màu chủ đạo của vật thể và nút đang chọn.
- Khung vẽ tay là `border-image` lấy từ `img/ink/*.svg` qua các biến `--f-*` (ví dụ `--f-box`, `--f-tab`); nền màu
  nước là ảnh `img/wash/*.webp`. Đầu mỗi trang con (trừ trang xem video) có `.chapter` với hình vẽ: Library rương báu, History sổ phép
  (`img/treasure/`), Studio cây đèn, Dashboard và admin la bàn sao, 404 tờ giấy rời (`img/spots/`). Ảnh và khung đều tạo bằng script trong
  `Design/3-Storybook/_src/`.
- Chữ tiêu đề và nút: Shantell Sans; chữ thường: Alegreya Sans (đều tự host trong `fonts/`).
- Không hiện khóa kênh, passphrase SRT hay QR Larix khi chưa bấm Hiện.
