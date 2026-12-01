# Máy chủ AI trung gian cho trang quản trị VACHE

Trang `/quan-tri/` gọi máy chủ này để dùng Claude (sửa chính tả, viết lại dễ đọc, sapo, tiêu đề,
kiểm tra quảng cáo y tế sai quy định, viết bài từ ý chính, chú thích ảnh, hỏi đáp cách dùng).
Khóa API Claude chỉ nằm trên máy chủ.

## Triển khai (Cloudflare Workers, gói miễn phí đủ dùng)
```bash
cd api && npm install
npx wrangler secret put ANTHROPIC_API_KEY   # khóa API Claude của Hội/RubiMe
npx wrangler secret put ADMIN_TOKEN         # mã truy cập, nhập ở Cài đặt của trang quản trị
npx wrangler deploy
```
Sau đó vào **Quản trị → Cài đặt → Kết nối trợ lý AI**, dán địa chỉ `https://vache-ai.<tài-khoản>.workers.dev`
và mã truy cập, bấm **Thử kết nối**.

## Ghi chú
- Mô hình: `claude-opus-5-5`, effort `low` (tác vụ biên tập ngắn, trả lời nhanh). Đổi trong `worker.js`.
- Bật `fallbacks: "default"` (server-side fallback, beta): nếu bộ lọc an toàn từ chối, API tự chạy lại
  bằng mô hình dự phòng trong cùng lượt gọi. Muốn tắt thì xóa 2 dòng `betas`/`fallbacks`.
- Bản chính thức nên thay `ADMIN_TOKEN` dùng chung bằng phiên đăng nhập từng người (OTP).
