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
