# Hướng dẫn cộng tác — bối cảnh, ý định và việc đang làm

Dành cho thành viên nhóm và trợ lý AI (Claude của người khác) tham gia repo VACHE. Đọc cùng `CLAUDE.md` ở thư mục gốc.

## 1. Ý định của công việc (vì sao làm)
- **Giữ quyền làm chủ website**: repo hiện chỉ có bản build tĩnh do đơn vị cũ (siba.solutions) bàn giao; mục tiêu là nắm cả source,
  tên miền, và giao lại cho Hội **một trang quản trị tự dùng được**.
- **Người dùng trên 65 tuổi** → trang quản trị phải “thông minh”: nói thành chữ, trợ lý AI sửa giúp, chữ to, ít bước.
- **Phân quyền rõ ràng**: Văn phòng TW Hội quản trị; Tổng biên tập duyệt bài; biên tập viên viết bài; thư ký chi hội quản lý hội viên đơn vị mình.
- **Nguồn kinh phí bền vững**: “Chợ Sức khỏe VACHE” (hợp tác Droppii) — hội viên mua sỉ/lẻ, nền tảng hưởng % giao dịch, Quỹ Hội nhận phần trích minh bạch.
- Yêu cầu gốc của Hội (5 mảng nội dung + 5 câu hỏi quản trị): xem `docs/BAO-CAO-KY-THUAT.md`.

## 2. Quyết định đã chốt — đừng làm lại hoặc đi ngược
| Quyết định | Lý do |
|---|---|
| **Nâng cấp** website hiện có, không xây mới | 634 trang, 500 bài, tốc độ tốt |
| Trang quản trị viết bằng **JS thuần, không build**, chạy trên GitHub Pages | Ai cũng sửa được, không phụ thuộc công cụ |
| Hội viên quản lý theo **3 nhóm tách riêng**: ① Loại hội viên (chính thức / danh dự / liên kết) ② Chức danh (Lãnh đạo Hội, Ủy viên TW, Trưởng VPĐD, Chủ tịch chi hội) ③ Đơn vị (Trung tâm CSSK, Chi hội, Liên chi hội…) | Theo bản đề xuất phân loại của Hội |
| **5 vai trò**: Quản trị hệ thống · Tổng biên tập · Biên tập viên · Quản lý hội viên · Chỉ xem | Khớp bộ máy của Hội |
| Quy trình bài: **Nháp → Chờ duyệt → Duyệt & đăng / Trả lại kèm lời nhắn** | Kiểm soát nội dung trước khi công khai |
| AI chọn được **Claude / ChatGPT / Gemini**, mặc định Claude; mọi khóa nằm ở máy chủ `api/` | Linh hoạt chi phí, an toàn khóa |
| Đăng nhập bản chính thức: **số điện thoại + OTP Zalo**, không mật khẩu | Người cao tuổi khó nhớ mật khẩu |
| Chợ: **hoa hồng 1 tầng**, Hội **không kinh doanh trực tiếp**, không nhãn “VACHE khuyên dùng” | Tránh đa cấp, giữ uy tín pháp lý của Hội |
| Kênh Chợ ưu tiên **Zalo Mini App** | Người cao tuổi đã quen Zalo |
| Nhắc hội phí ngay trên danh sách hội viên: nút Zalo / Tin nhắn / Email từng người + tick hàng loạt | Thư ký chi hội làm được trong 1 phút |
| **Không** đưa tài liệu chiến lược kinh doanh, tỷ lệ phân chia lên repo này | Repo công khai |

## 3. Hiện trạng (01/12/2026)
- ✅ `quan-tri/`: bản trình diễn đầy đủ (soạn bài + AI + nói thành chữ, chỉnh ảnh, duyệt bài, hội viên, doanh nghiệp, cơ cấu tổ chức, **hội phí & miễn giảm**, **liên lạc & nhắc phí** (nút Zalo/Tin nhắn/Email + tick hàng loạt), **báo cáo & thống kê**, phân quyền, nhật ký, cài đặt, chọn AI).
- ⏳ Chưa làm: sổ thu & đối soát hội phí (mục 04 bản đề xuất); gửi tin tự động thật qua Zalo OA/SMS.
- ✅ `api/`: Worker gọi Claude (SDK chính thức) / ChatGPT / Gemini (REST). Chưa triển khai — cần khóa thật.
- ✅ `tests/quan-tri.e2e.cjs`: kiểm thử đầu-cuối.
- ⏳ Chưa có source Astro gốc; chưa có cơ sở dữ liệu thật; “Duyệt & đăng” chưa tự lên trang công khai.
- ⏳ App Chợ Sức khỏe: làm ở **phiên/nhánh riêng** (`claude/cho-suc-khoe-app`), thư mục dự kiến `cho/`.

## 4. Việc tiếp theo (ai nhận thì ghi tên vào PR)
| # | Việc | Ghi chú |
|---|---|---|
| 1 | Triển khai `api/` lên Cloudflare, nối vào Cài đặt | Xem `api/README.md` |
| 2 | Cơ sở dữ liệu thật (Cloudflare D1 hoặc Supabase) thay `localStorage` | Giữ nguyên cấu trúc dữ liệu trong `seed.js` |
| 3 | Đăng nhập OTP Zalo/SMS | Thay màn hình chọn tài khoản mẫu |
| 4 | “Duyệt & đăng” → commit bài vào repo → web tự build | Cần source Astro hoặc khung dựng lại |
| 5 | CSDL Liên chi hội / Chi hội / Viện / Trung tâm / VPĐD / DN + chế độ báo cáo online | Theo mục I.3 văn bản yêu cầu của Hội |
| 6 | Hội phí online (VietQR) + nhắc tự động qua Zalo OA | Mục I.5 |
| 7 | App Chợ Sức khỏe | Phiên riêng, theo tài liệu chiến lược Chợ (nội bộ, không lưu trên repo công khai — xin chủ dự án) |

## 5. Cách làm việc với Claude trên repo này
1. Mở phiên Claude Code trên repo `vlt1979/VACHE` (cần được chủ repo cấp quyền). Claude tự đọc `CLAUDE.md`.
2. Giao việc theo mẫu:
   > Đọc `CLAUDE.md` và `docs/HUONG-DAN-CONG-TAC.md`. Làm việc số … trong mục 4. Làm trên nhánh mới, chạy `tests/quan-tri.e2e.cjs`, mở PR nháp mô tả bằng tiếng Việt.
3. Một phiên = một việc. Việc lớn (như Chợ) tách phiên riêng để tiết kiệm token và không lẫn bối cảnh.
4. Khi xong, cập nhật mục 3 và 4 của file này trong cùng PR để người sau nắm được.

## 6. Tài liệu liên quan
- `docs/BAO-CAO-KY-THUAT.md` — hiện trạng kỹ thuật, lộ trình, chi phí
- Chiến lược Chợ × Droppii và kịch bản họp là **tài liệu nội bộ**, không lưu trên repo công khai — xin chủ dự án khi cần.
- `api/README.md` — triển khai máy chủ AI
