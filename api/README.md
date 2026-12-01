# Máy chủ AI trung gian cho trang quản trị VACHE

Trang `/quan-tri/` gọi máy chủ này để dùng **Claude, ChatGPT hoặc Gemini** (người dùng chọn trong ô thả xuống) (sửa chính tả, viết lại dễ đọc, sapo, tiêu đề,
kiểm tra quảng cáo y tế sai quy định, viết bài từ ý chính, chú thích ảnh, hỏi đáp cách dùng).
Mọi khóa API chỉ nằm trên máy chủ. Cài khóa nào thì AI đó hiện “sẵn sàng”; chưa cài thì bị làm mờ trong ô chọn.

## Triển khai (Cloudflare Workers, gói miễn phí đủ dùng)
```bash
cd api && npm install
npx wrangler secret put ANTHROPIC_API_KEY   # Claude (khuyến nghị làm mặc định)
npx wrangler secret put OPENAI_API_KEY      # ChatGPT — tùy chọn
npx wrangler secret put GEMINI_API_KEY      # Gemini — tùy chọn
npx wrangler secret put ADMIN_TOKEN         # mã truy cập, nhập ở Cài đặt của trang quản trị
npx wrangler deploy
```
Sau đó vào **Quản trị → Cài đặt → Kết nối trợ lý AI**, dán địa chỉ `https://vache-ai.<tài-khoản>.workers.dev`
và mã truy cập, bấm **Thử kết nối**.

## Giao thức
- `GET /` (kèm `Authorization: Bearer <ADMIN_TOKEN>`) → `{"providers":{"claude":true,"openai":false,"gemini":true}}`
- `POST /` `{"provider":"claude|openai|gemini","task":"chinh_ta|de_doc|sapo|tieu_de|kiem_tra|viet_tu_y|chu_thich_anh|hoi_dap","text":"…","image":"data:image/webp;base64,…"}` → `{"text":"…","truncated":false}`

## Ghi chú
- Claude gọi qua SDK chính thức `@anthropic-ai/sdk` (`worker.js`); ChatGPT và Gemini gọi qua REST API chính thức (`providers-other.js`).
  Tên mô hình ChatGPT/Gemini đặt ở `wrangler.toml` (`OPENAI_MODEL`, `GEMINI_MODEL`) — kiểm tra tên mới nhất của hãng trước khi triển khai.
- Mô hình: `claude-opus-5-5`, effort `low` (tác vụ biên tập ngắn, trả lời nhanh). Đổi trong `worker.js`.
- Bật `fallbacks: "default"` (server-side fallback, beta): nếu bộ lọc an toàn từ chối, API tự chạy lại
  bằng mô hình dự phòng trong cùng lượt gọi. Muốn tắt thì xóa 2 dòng `betas`/`fallbacks`.
- Bản chính thức nên thay `ADMIN_TOKEN` dùng chung bằng phiên đăng nhập từng người (OTP).
