# CLAUDE.md — Hướng dẫn cho Claude (và người) cùng làm repo VACHE

Đọc file này trước khi sửa bất cứ gì. Chi tiết bối cảnh, quyết định đã chốt và việc đang làm: `docs/HUONG-DAN-CONG-TAC.md`.

## Dự án là gì
Website của **Hội Giáo dục Chăm sóc Sức khỏe Cộng đồng Việt Nam (VACHE)** — `suckhoecongdong.net.vn`, xem trước tại
`https://vlt1979.github.io/VACHE/`. Người dùng là cán bộ, hội viên của Hội — giao diện phải dễ dùng, cỡ chữ bình thường.

## Cấu trúc
| Đường dẫn | Là gì | Được sửa? |
|---|---|---|
| `index.html`, `tin-tuc/`, `chuyen-muc/`, `tag/`, `_astro/`, `media/`, `search-index.json`, `sitemap-*`, `rss.xml` … | **Bản build tĩnh của Astro** (không có source gốc trong repo) | Hạn chế. Chỉ sửa khi được yêu cầu rõ; sửa tay sẽ mất khi có source và build lại |
| `quan-tri/` | Trang quản trị (HTML/CSS/JS thuần, không build) | Có |
| `tien-ich/` | Trang Tiện ích của Hội viên — bản trình diễn (HTML/CSS/JS thuần); cấu hình ở `tien-ich/config.js` (không chứa tỷ lệ phân chia) | Có |
| `api/` | Máy chủ AI trung gian (Cloudflare Worker): Claude / ChatGPT / Gemini | Có |
| `tests/` | Kiểm thử Playwright | Có |
| `docs/` | Báo cáo, chiến lược, kịch bản họp, hướng dẫn cộng tác | Có |

## Quy tắc bắt buộc
1. **Giao diện tiếng Việt có dấu**, lời lẽ lễ phép, đơn giản. Không dùng thuật ngữ kỹ thuật trên giao diện.
2. **Giao diện chuẩn, cỡ chữ bình thường:** chữ nền theo biến `--fs` (16px ở `quan-tri/`, 15px ở `tien-ich/`; người dùng tự phóng to trong Cài đặt),
   tương phản tốt, thao tác nguy hiểm phải hỏi xác nhận, luôn có đường quay lại. Dùng token màu trong `quan-tri/app.css` (`--brand #d0021b`, `--accent #f9dc1c`).
3. **Không có bước build** cho `quan-tri/`: giữ JS thuần, không thêm framework/npm cho phần chạy trên trình duyệt.
   Mọi đường dẫn tương đối (site chạy cả ở tên miền gốc lẫn đường dẫn con `/VACHE/`).
4. **Không bao giờ đưa khóa API, mật khẩu, mã truy cập vào repo hoặc vào code chạy trên trình duyệt.** Khóa nằm trong `wrangler secret`.
5. **Không commit dữ liệu thật của hội viên** (họ tên, SĐT, CCCD…). `quan-tri/seed.js` chỉ chứa dữ liệu mẫu.
6. Mỗi thao tác thay đổi dữ liệu trong trang quản trị phải gọi `log(...)` (nhật ký minh bạch) và kiểm tra quyền bằng `can("…")`.
   Thêm quyền mới: khai báo ở `SEED.permissions` và `SEED.matrix` trong `seed.js`.
7. Nội dung y tế: không viết lời quảng cáo kiểu “chữa khỏi”, “thay thế thuốc”; không gắn “VACHE chứng nhận/khuyên dùng” lên sản phẩm.
8. **Trang Tiện ích Hội viên** (`tien-ich/`) — Hội không được kinh doanh nên **không gọi là “chợ/sàn”** trên giao diện của Hội: hoa hồng **chỉ 1 tầng**, không phí gia nhập, không ký quỹ — tránh mô hình đa cấp. Chi tiết trong tài liệu chiến lược (nội bộ, không lưu trên repo công khai — xin chủ dự án). **Không** đưa tỷ lệ phân chia vào repo.

## Kiểm thử trước khi đẩy code
```bash
python3 -m http.server 8765
```
```bash
node tests/quan-tri.e2e.cjs
node tests/tien-ich.e2e.cjs
```
Phải in “Tất cả kiểm tra đạt”. Thêm chức năng mới → thêm bước kiểm tra tương ứng vào `tests/quan-tri.e2e.cjs`.
Kiểm tra cú pháp nhanh: `node --check quan-tri/app.js`.

## Git
- Làm trên nhánh riêng, mở Pull Request vào `main`, mô tả bằng tiếng Việt: làm gì, vì sao, đã kiểm thử gì.
- Không force-push lên nhánh người khác, không sửa lịch sử `main`.
- Đầu PR ghi rõ phần nào là **bản trình diễn** (dữ liệu trình duyệt, AI chế độ thử) và phần nào chạy thật.
