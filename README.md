# StreamHub

Hệ thống streaming NT536 Project 3. Hướng dẫn cài đặt hoàn thiện ở G10. Nhật ký bàn giao: [HANDOFF.md](HANDOFF.md).

## Thư viện bên ngoài

Phần streaming (player HLS và DASH, ABR, phát từ trình duyệt, máy chủ Node) tự viết, không dùng thư viện.
Ngoài phần streaming chỉ dùng:

| Thư viện | Dùng cho | Giấy phép |
|---|---|---|
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (Kazuhiko Arase), `web/vendor/qrcode.js` | Vẽ mã QR chia sẻ và QR Larix | MIT |
| [Manrope](https://github.com/sharanda/manrope) (Mikhail Sharanda), `web/fonts/` | Font chữ duy nhất của web | SIL Open Font License 1.1 |
| [Lucide](https://lucide.dev), `web/img/icons.svg` | Biểu tượng | ISC |
