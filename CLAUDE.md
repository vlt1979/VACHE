# CLAUDE.md — Hướng dẫn cho Claude (và người) cùng làm repo VACHE (công khai)

## Repo này là gì
Bản build tĩnh của website **Hội Giáo dục Chăm sóc Sức khỏe Cộng đồng Việt Nam (VACHE)** — `suckhoecongdong.net.vn`,
xem trước tại `https://vlt1979.github.io/VACHE/`. Repo **công khai**, chỉ chứa website.

Trang quản trị, Trang Tiện ích của Hội viên, máy chủ AI, kiểm thử và tài liệu nội bộ nằm ở **repo riêng tư** của chủ dự án
(xin quyền truy cập từ chủ dự án). Đừng đưa chúng trở lại đây.

## Quy tắc bắt buộc
1. **Repo công khai:** không đưa vào đây khóa API, mật khẩu, dữ liệu hội viên, tỷ lệ phân chia, tài liệu chiến lược,
   ảnh chụp màn hình có dữ liệu hội viên, hay mã nguồn trang quản trị.
2. Các tệp website (`index.html`, `tin-tuc/`, `chuyen-muc/`, `tag/`, `_astro/`, `media/`, `search-index.json`, `sitemap-*`, `rss.xml` …)
   là **bản build tĩnh của Astro** (chưa có source gốc). Chỉ sửa khi được yêu cầu rõ; sửa tay sẽ mất khi build lại.
3. Mọi đường dẫn nội bộ là tương đối (site chạy cả ở tên miền gốc lẫn đường dẫn con `/VACHE/`).
4. Trang quản trị (repo riêng tư) đọc `search-index.json` của website này — giữ nguyên định dạng tệp đó.
5. Nội dung y tế: không viết lời quảng cáo kiểu “chữa khỏi”, “thay thế thuốc”; không gắn “VACHE chứng nhận/khuyên dùng”.

## Git
- Làm trên nhánh riêng, mở Pull Request vào `main`, mô tả bằng tiếng Việt.
- Không force-push, không sửa lịch sử `main`.
