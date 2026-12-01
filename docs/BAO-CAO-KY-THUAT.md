# Báo cáo kỹ thuật — Website VACHE & Trang quản trị

*RubiMe · 01/12/2026*

## 1. Hiện trạng repo `vlt1979/VACHE`
| Hạng mục | Thực tế |
|---|---|
| Nội dung | 634 trang, 500 bài viết, 507 ảnh, 13 văn bản, 89 thẻ — đầy đủ, chạy tốt |
| Công nghệ | **Bản build tĩnh** của Astro (thư mục `_astro/`, HTML đã biên dịch) |
| Source code gốc | **KHÔNG có** trong repo — không có `src/`, `astro.config`, `package.json`, file nội dung Markdown |
| Đăng nhập / form hội viên | Chỉ là giao diện, không có máy chủ (README ghi rõ) |
| Tên miền | Đã chuẩn bị `suckhoecongdong.net.vn`, chưa có `CNAME` |

**Kết luận:** chúng ta đang giữ *thành phẩm*, chưa giữ *khuôn đúc*. Muốn thêm/sửa giao diện, thêm chuyên mục, hay
cho bài đăng từ trang quản trị tự lên web, cần source Astro gốc. Nếu không có, phương án dự phòng là RubiMe dựng lại
khung Astro từ HTML hiện có (ước tính 3–5 ngày công) — khả thi vì có đủ HTML, CSS token, ảnh và `search-index.json`.

### Cần yêu cầu bên siba.solutions bàn giao
1. Toàn bộ source Astro (repo git có lịch sử), file nội dung bài viết (Markdown/JSON), script build/xử lý ảnh.
2. Tài khoản & quyền: tên miền `suckhoecongdong.net.vn` (nhà đăng ký, DNS), hosting cũ `vache.williamtran.tech`, Google Search Console, Analytics.
3. Biên bản bàn giao + cam kết không giữ bản quyền độc quyền với giao diện đã thanh toán.

## 2. Đã làm hôm nay — Trang quản trị `/quan-tri/`
Chạy ngay trên GitHub Pages, không cần cài đặt: `https://vlt1979.github.io/VACHE/quan-tri/` (sau khi gộp nhánh).

Giao diện chuẩn, dễ dùng: chữ 16px (có 3 cỡ để chọn), nút rõ ràng, mỗi màn hình một việc, nút **❓ Hỏi trợ lý** luôn hiện.

| Chức năng | Chi tiết |
|---|---|
| **Soạn bài + AI** | Gõ hoặc **🎤 nói thành chữ** (tiếng Việt). Khung Trợ lý AI: sửa chính tả · viết lại dễ đọc · viết sapo · gợi ý tiêu đề · **kiểm tra quảng cáo y tế/TPCN sai quy định** · viết bài từ ý chính · chú thích ảnh (AI nhìn ảnh) |
| **Chỉnh ảnh** | Tự làm đẹp, xoay, chỉnh sáng/tương phản, cắt khung 16:9/4:3/1:1, tự nén WebP |
| **Quy trình duyệt** | Nháp → Gửi duyệt → Tổng biên tập *Duyệt & đăng* hoặc *Trả lại kèm lời nhắn (nói được)* |
| **Hội viên** | Mô hình 3 nhóm theo đề xuất: ① Loại hội viên ② Chức danh ③ Đơn vị. Lọc, tìm, duyệt kết nạp, xuất/nhập Excel (chống trùng), nhắc hội phí |
| **Phân quyền** | 5 vai trò × 14 quyền, ma trận tích ô; Quản lý hội viên chỉ thấy đơn vị mình + cấp dưới |
| **Khác** | Danh bạ doanh nghiệp, cây cơ cấu tổ chức, nhật ký thao tác, sao lưu/khôi phục |
| **Máy chủ AI** | `api/worker.js` (Cloudflare Worker + Claude). Khóa API chỉ ở máy chủ |

**Giới hạn của bản trình diễn (nói rõ khi họp):** dữ liệu lưu trong trình duyệt từng máy; đăng nhập là chọn tài khoản mẫu;
“Duyệt & đăng” đưa bài vào hàng chờ, chưa tự lên trang web công khai; AI ở chế độ thử cho tới khi triển khai `api/`.

## 3. Lộ trình lên bản chính thức
| Giai đoạn | Thời gian | Nội dung |
|---|---|---|
| **1. Trình diễn** | Hôm nay | Trang quản trị + AI (đã xong) |
| **2. Vận hành thật** | 2–3 tuần | Cơ sở dữ liệu (Cloudflare D1 hoặc Supabase), đăng nhập **SĐT + OTP Zalo** (không mật khẩu), bài duyệt xong tự commit vào repo → web tự build lại trong 1–2 phút, kho ảnh R2 |
| **3. Đủ 5 mảng theo văn bản yêu cầu của Hội** | 1–2 tháng | CSDL Liên chi hội/Chi hội/Viện/Trung tâm/VPĐD/DN; chế độ báo cáo online của đơn vị; hội phí online (VietQR) + nhắc tự động qua Zalo OA; quyên góp từ thiện minh bạch |
| **4. Trang Tiện ích Hội viên & Đào tạo hội viên** | Song song từ tháng 2 | Theo tài liệu chiến lược (nội bộ, không lưu trên repo công khai — xin chủ dự án) |

**Chi phí vận hành ước tính:** hosting ≈ 0đ (GitHub Pages/Cloudflare gói miễn phí), AI biên tập vài trăm nghìn – 1 triệu đồng/tháng ở mức dùng của Ban biên tập, OTP Zalo ZNS theo tin nhắn.
