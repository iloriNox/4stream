# 4Stream

Hệ thống streaming của NT536 Project 3: phát live bằng RTMP, SRT hoặc ngay trên trình duyệt, xem bằng HLS và
MPEG-DASH với player tự viết, tự đổi chất lượng theo mạng, ghi hình thành thư viện VOD, restream lên YouTube,
Facebook, Twitch, và một trang quản trị để vận hành toàn bộ. Nhật ký bàn giao từng phần: [HANDOFF.md](HANDOFF.md).

## Tính năng và nơi xem

| Tính năng | Ở đâu |
|---|---|
| Trang chủ một màn hình: ba nút LIVE, Library, History | `/` |
| Xem live (HLS, tối đa 7 mức 144p đến 1440p, tự đổi theo mạng) | `/watch.html?c=main` |
| Xem live bản MPEG-DASH | `/watch.html?c=main&p=dash` |
| Xem VOD, nhớ chỗ đang xem | `/watch.html?v=vod-sample` |
| Thư viện bản ghi và video tải lên; mục **Uploads** có nút tải lên, hai thanh hạn mức và video của bạn | `/library.html` |
| Tải video lên không cần khóa ngay trong Library: 4 GB một file, mỗi trình duyệt 5 video và 4 GB | `/library.html#uploads` |
| Lịch sử xem | `/history.html` |
| Studio của người phát, mở bằng khóa kênh: phát camera, nối OBS, ghi hình, tải video lên, restream, chat | `/studio.html` |
| Thống kê luồng (bitrate, fps, độ phân giải, số người xem) | `/dashboard.html` |
| Quản trị: kênh và khóa, restream, chất lượng, video, SRT, log, mật khẩu | `/admin/` |
| VOD qua RTMP (VLC) | `rtmp://<IP>/vod/sample.mp4` |

## Kiến trúc

```
OBS, Larix (RTMP)  ─┐                         ┌─ HLS fMP4 7 mức ── /hls/<kênh>/master.m3u8
OBS, Larix (SRT)   ─┼─ nginx-rtmp :1935 ── FFmpeg (một tiến trình mỗi kênh) ─┼─ DASH ── /dash/<kênh>/manifest.mpd
Trình duyệt (HTTP) ─┘        │                └─ ảnh thu nhỏ thumb.jpg
                             ├─ ghi FLV ── record-done.sh ── MP4 ── thư viện VOD (HLS)
                             └─ FFmpeg -c copy ── YouTube, Facebook (RTMPS), Twitch
Node.js :8090 (server/): hook on_publish, API, SSE chat, upload, trang quản trị. nginx :80/:443 phục vụ web và media.
```

Không dùng framework. Phần streaming (player HLS và DASH, thuật toán ABR, phát từ trình duyệt, máy chủ Node) tự viết.

## Yêu cầu máy chủ

- Ubuntu Server 24.04 LTS, 2 vCPU trở lên, 4 GB RAM, 20 GB ổ đĩa.
- Mở cổng 22, 80, 443, 1935 (TCP), 9000–9002 (UDP, phát SRT) và 9100–9102 (UDP, xem SRT; cổng xem = cổng phát + 100).
- Tài khoản có quyền `sudo`.

## Cài đặt bằng một lệnh

```bash
sudo apt-get install -y git
git clone https://github.com/<tài-khoản>/4stream.git
cd 4stream
sudo bash scripts/install.sh
```

Lần đầu mất khoảng 5 phút vì phải biên dịch nginx. Script làm lần lượt:

1. Cài gói cần thiết (`ffmpeg`, `logrotate`, `socat`, công cụ biên dịch), biên dịch nginx 1.30.8 kèm module RTMP, cài
   Node.js 24.
2. Tạo user hệ thống `fourstream` và các thư mục `/srv/4stream/{vod,hls,dash,rec,uploads}`, `/var/log/4stream`.
3. Tạo `/etc/4stream/config.json` (quyền 600) từ `conf/config.example.json` nếu chưa có, rồi sinh khóa ngẫu nhiên
   cho từng kênh và passphrase SRT.
4. Chép cấu hình nginx, web, server, trang quản trị và luật xoay log `/etc/logrotate.d/4stream`.
5. Kiểm tra cấu hình nginx, bật và khởi động lại `nginx`, `4stream` (tự chạy khi máy khởi động).

Chạy lại script bất cứ lúc nào để cập nhật sau khi `git pull`. Khóa, mật khẩu và cấu hình đã có được giữ nguyên.
Không chạy lúc đang phát thật: nginx khởi động lại thì bản ghi của buổi đó không thành MP4.

## Đăng nhập trang quản trị

Lần chạy đầu, server tạo mật khẩu quản trị ngẫu nhiên và in ra log đúng một lần:

```bash
sudo journalctl -u 4stream | grep "Admin password"
```

Mở `http://<IP>/admin/`, đăng nhập, vào tab **Account** đổi mật khẩu khác (tối thiểu 8 ký tự). Mật khẩu chỉ được lưu
dạng băm scrypt. Sai 5 lần thì khóa 5 phút. Mỗi lần đăng nhập dùng được tối đa 12 giờ.

| Tab | Làm được gì |
|---|---|
| Overview | CPU, RAM, mạng, ổ đĩa, đồ thị 60 giây, các kênh đang live |
| Channels | Thêm, xóa kênh; xem, sao chép, đổi khóa; bật tắt ghi hình (áp dụng ngay khi đang live); QR cho Larix |
| Restream | Bật tắt từng nền tảng, đổi kênh nguồn, URL, khóa (khóa đã lưu không hiện lại) |
| Quality | Chọn codec H.264, H.265 hoặc AV1, tốc độ mã hóa, thêm bớt mức chất lượng |
| Videos | Tải video lên (tối đa 4 GB), đổi tên, xóa |
| SRT | Cổng, độ trễ, passphrase, kênh nhận |
| Logs | Xem 200 dòng cuối của từng file log, lọc theo mức, tự cập nhật |

## Phát thử

| Nguồn | Cách làm |
|---|---|
| OBS | Settings → Stream: Server `rtmp://<IP>/live`, Stream Key lấy ở tab Channels (hoặc `bash scripts/key.sh main`) |
| Camera điện thoại, trình duyệt | Studio trên máy tính → Go live → **Phone camera**, quét mã **Use the phone browser**, chọn Back camera hoặc Front camera, bấm Go live (cần link HTTPS) |
| Camera điện thoại, app Larix | Studio → **Phone camera** → mã **Use the Larix app**, hoặc tab Channels → **Larix QR** |
| SRT (OBS, Larix) | `srt://<IP>:9000?mode=caller&passphrase=<passphrase>&pbkeylen=16`, passphrase ở tab SRT |
| Trình duyệt | Mở `/studio.html` trên link HTTPS, dán khóa kênh `phone`, Go live → This browser, chọn camera, màn hình hoặc Screen + camera (camera nằm góc dưới bên phải, bật tắt từng nguồn khi đang live) |
| Không có camera | `bash scripts/fake-live.sh "$(bash scripts/key.sh test)" 60` phát hình thử 60 giây vào kênh `test` |

Sai khóa thì bị từ chối. Mỗi kênh chỉ nhận một nguồn phát cùng lúc.

Xem qua SRT: trên trang xem một kênh đang live, bấm **SRT**, video phát ngay trong trang (trễ khoảng 1,5 giây). Trình duyệt không mở được kết nối SRT nên máy chủ nhận SRT rồi chuyển sang trang qua WebSocket `/api/srt`. Muốn xem SRT trực tiếp bằng VLC hoặc `ffplay` thì lấy link ở **Share → Watch in VLC over SRT** (`srt://<IP>:<cổng phát + 100>`, mỗi kênh một người xem VLC cùng lúc).

## Video VOD

- Người xem không cần khóa: mục **Uploads** trong Library (`/library.html#uploads`; địa chỉ cũ `/upload.html` tự
  chuyển về đây). Bấm **Upload a video**, chọn file là tải lên ngay; thẻ video hiện phần trăm và nút **Cancel**, rồi
  **Converting**, **Processing**, **Ready** ngay trong mục này. Hai thanh hạn mức cho biết số video và dung lượng đã
  dùng. Mỗi file tối đa 4 GB, mỗi trình duyệt giữ tối đa 5 video và 4 GB, một file một lúc; xóa bớt video thì tải
  thêm được. Trình duyệt tạo một mã khách ngẫu nhiên (localStorage `4s-guest`) và gửi trong header `X-Guest-Id`;
  server chỉ lưu bản băm SHA-256 của mã nên `/api/vod` không lộ ai đã tải. Video của mọi khách cộng lại tối đa 10 GB
  để ổ VM còn chỗ cho ghi hình. Video hiện nhãn **Guest upload**; admin xóa được ở tab Videos.
- Người phát tải lên ở **Studio** (`/studio.html`, mở bằng khóa kênh), tab **Videos**: tối đa 2 GB, mỗi kênh một
  file một lúc. Mục Uploads của Library có đường dẫn sang tab này. Video thuộc về kênh: chủ kênh đổi tên và xóa được
  ở mục **Your videos**.
- Admin tải lên ở tab **Videos** của trang quản trị, tối đa 4 GB, đổi tên và xóa được mọi video.
- Cả ba cách: file không phải H.264/AAC được chuyển mã, video không có tiếng được thêm track câm, rồi cắt thành HLS
  (tối đa 7 mức, không cao hơn video gốc). Tên đoạn HLS có mã phiên, nên khi chuyển mã lại CDN không trả nhầm bản cũ.
- Hoặc tạo video mẫu cho `rtmp://<IP>/vod/sample.mp4` và `/watch.html?v=vod-sample`:

```bash
sudo bash scripts/vod-sample.sh <video.mp4>
```

- Mỗi buổi live được ghi lại (nếu kênh bật **Record**), hết buổi tự thành MP4 và hiện trong thư viện.

## Tên miền, HTTPS và web trên Vercel

1. Tạo tên miền miễn phí ở DuckDNS trỏ về IP máy chủ.
2. Trên máy chủ: `sudo bash scripts/https.sh <tên>.duckdns.org <email>` (xin chứng chỉ Let's Encrypt, tự gia hạn).
3. Trong repo: `bash scripts/set-domain.sh <tên>.duckdns.org <dự-án>.vercel.app`, commit và push.
4. Trên Vercel: import repo, Root Directory là `web`, deploy. VOD qua HLS ưu tiên CDN của Vercel khi mở web từ
   cả DuckDNS lẫn Vercel. Máy chủ gốc phục vụ live HLS/DASH, RTMP, API và trang quản trị.
5. Khi đã có chứng chỉ, cổng 80 của tên miền tự chuyển sang HTTPS (trừ `/.well-known/acme-challenge/` để certbot gia
   hạn). Trên Vercel, `/admin` chuyển về `https://<tên>.duckdns.org/admin/`.
6. Giờ máy chủ hoạt động ghi ở `SERVER_HOURS` trong `web/config.js`. Ngoài giờ, trang báo "The server is resting" và
   tự mở lại khi máy chủ bật.

## Kiểm tra

```bash
sudo -v
bash scripts/check.sh g10
```

Script chạy lần lượt kiểm tra của G1 đến G10 và in `OK` hoặc `ERROR` cho từng mục (khoảng 70 giây, có phát thử vào
kênh `test`). `g7` in `SKIP` cho đến khi chạy `set-domain.sh`.

## Log

| File | Nội dung |
|---|---|
| `/var/log/4stream/app.log` | Sự kiện của server, mỗi dòng một JSON: publish, ghi hình, restream, upload, đăng nhập |
| `/var/log/4stream/rtmp-access.log` | Mỗi phiên RTMP: IP, lệnh (PUBLISH, PLAY), ứng dụng, lượng dữ liệu, thời lượng. Không ghi tên luồng vì lúc PUBLISH tên luồng chính là khóa |
| `/var/log/4stream/ffmpeg/*.log` | Từng tiến trình FFmpeg: `transcode-<kênh>`, `relay-<nền tảng>`, `srt`, `ingest`, `vod` |
| `/usr/local/nginx/logs/access.log`, `error.log` | Truy cập HTTP và lỗi của nginx |
| `journalctl -u 4stream` | Đầu ra của dịch vụ Node |

Khóa và passphrase được thay bằng `***` trước khi ghi log. Log xoay vòng hằng ngày, giữ 14 ngày, file cũ được nén.

## Bảo mật

- Khóa kênh, khóa nền tảng, passphrase SRT và mật khẩu quản trị (dạng băm) chỉ nằm trong `/etc/4stream/config.json`,
  quyền 600, không bao giờ vào repo (`.gitignore` chặn `config.json`, `.env`, `*.key`, `*.pem`).
- `/stat` và `/control/` của nginx chỉ mở cho localhost. Trang quản trị không cho nhúng iframe, cookie `HttpOnly`,
  `SameSite=Strict`, thêm `Secure` khi chạy HTTPS.
- Phát từ trình duyệt gửi khóa trong header `X-Stream-Key`, không đặt trong URL, nên khóa không vào log truy cập.
- Máy chủ không mã hóa lại khi restream, chỉ chép luồng (`-c copy`).

## Cấu trúc repo

```
admin/      trang quản trị (HTML, CSS, JS)
conf/       nginx.conf, locations.conf, https.template, 4stream.service, logrotate, config.example.json
scripts/    install.sh, check.sh, key.sh, fake-live.sh, fake-sinks.sh, vod-sample.sh, https.sh, set-domain.sh
server/     máy chủ Node: main.js, live.js, ladder.js, vod.js, restream.js, srt.js, srtws.js, rtmpws.js, admin.js, auth.js, ...
web/        trang web và player: watch, library, history, broadcast, dashboard; js/player.js, hls.js, dash.js, abr.js
evidence/   minh chứng theo từng phần
```

## Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| OBS báo không kết nối được | Kiểm tra cổng 1935 đã mở, khóa đúng kênh (tab Channels) |
| Trang xem báo "Channel main is not live yet" | Chưa có nguồn phát, hoặc FFmpeg đang khởi động (đợi vài giây). Xem `ffmpeg/transcode-main.log` |
| Trang xem báo không phát được định dạng video | Đang dùng H.265 hoặc AV1 mà trình duyệt không hỗ trợ: tab Quality chọn lại H.264 |
| Restream báo Retrying | Khóa nền tảng sai hoặc nền tảng chưa tạo buổi live. Xem `ffmpeg/relay-<tên>.log` |
| Không đăng nhập được trang quản trị | Lấy lại mật khẩu đầu bằng `journalctl` ở trên. Quên mật khẩu đã đổi: xóa `admin.passwordHash` trong `config.json` rồi `sudo systemctl restart 4stream` để tạo mật khẩu mới |
| `check.sh` báo `sudo` | Chạy `sudo -v` trước để `sudo -n` trong script dùng được |

## Thư viện bên ngoài

Phần streaming (player HLS và DASH, ABR, phát từ trình duyệt, máy chủ Node) tự viết, không dùng thư viện.
Ngoài phần streaming chỉ dùng:

| Thư viện | Dùng cho | Giấy phép |
|---|---|---|
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (Kazuhiko Arase), `web/vendor/qrcode.js` | Vẽ mã QR chia sẻ và QR Larix | MIT |
| [Shantell Sans](https://github.com/arrowtype/shantell-sans) (Arrow Type), `web/fonts/` | Chữ tiêu đề và nút | SIL Open Font License 1.1 |
| [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans) (Huerta Tipográfica), `web/fonts/` | Chữ thường | SIL Open Font License 1.1 |
| [Lucide](https://lucide.dev), `web/img/icons.svg` | Biểu tượng | ISC |

Công cụ chạy trên máy chủ: nginx và [nginx-rtmp-module](https://github.com/arut/nginx-rtmp-module), FFmpeg, Node.js.
