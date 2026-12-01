/* Trang Tiện ích Hội viên VACHE — CẤU HÌNH (bản trình diễn).
 * Tên miền chính thức do Hội chọn và nhập ở trang quản trị (Cài đặt → Trang Tiện ích của Hội viên).
 * Mọi tỷ lệ dưới đây là GIẢ ĐỊNH để đàm phán, lấy theo docs/CHIEN-LUOC-TIEN-ICH-VACHE.md mục 5.
 * Sửa số ở đây là cả Trang Tiện ích và màn "Đối soát Tiện ích" đổi theo — không cần sửa code.
 *
 * LƯU Ý BẢO MẬT: repo đang công khai. Phần "nenTang" (tỷ lệ của công ty vận hành) chỉ được hiển thị
 * trong màn Đối soát (có kiểm tra quyền). Bản chính thức phải chuyển toàn bộ khối "phanChia" lên máy chủ.
 * Toàn bộ sản phẩm, giá, nhà cung cấp, hồ sơ pháp lý là DỮ LIỆU MẪU, không phải sản phẩm thật.
 */
window.CHO_CONFIG = {
  donViVanHanh: "Công ty vận hành nền tảng (tên mẫu — chưa thành lập)",

  /* Phân chia giá trị — tỷ lệ trên giá trị dòng hàng.
   * Bán lẻ: tính trên GIÁ NIÊM YẾT. Bán sỉ: tính trên GIÁ SỈ thực trả. */
  phanChia: {
    le: { uuDaiHoiVien: 0.06, gioiThieu: 0.10, quyTW: 0.03, quyChiHoi: 0.02, nenTang: 0.14 }, // tổng 35%
    si: { uuDaiHoiVien: 0,    gioiThieu: 0.02, quyTW: 0.01, quyChiHoi: 0.01, nenTang: 0.08 }  // tổng 12%
  },

  /* Bảng giá sỉ theo số lượng (giảm so với giá niêm yết). Dưới mức đầu tiên thì không mua sỉ được. */
  bacGiaSi: [
    { tu: 10, giam: 0.10 },
    { tu: 50, giam: 0.15 },
    { tu: 100, giam: 0.18 }
  ],

  /* Điểm thưởng: do công ty vận hành tài trợ (trích từ phần nền tảng), dùng để trừ hội phí. */
  diem: { moiDong: 10000, giaTriMotDiem: 200 }, // 1 điểm / 10.000đ thanh toán; 1 điểm = 200đ hội phí
  hoiPhiNam: 240000, // mức hội phí mẫu

  /* Ai được mua sỉ cho đơn vị: người có chức danh phụ trách đơn vị, hoặc hội viên tổ chức (doanh nghiệp). */
  muaSi: { chucDanh: ["lanh-dao", "truong-vp", "ct-chi-hoi"], toChuc: true },
  loaiDonViMua: ["Chi hội", "Trung tâm Chăm sóc sức khỏe cộng đồng", "Doanh nghiệp hội viên"],

  danhMuc: [
    { id: "dinh-duong", ten: "Dinh dưỡng người cao tuổi", ic: "🥣" },
    { id: "thiet-bi", ten: "Thiết bị y tế gia đình", ic: "🩺" },
    { id: "duoc-lieu", ten: "Dược liệu của doanh nghiệp hội viên", ic: "🌿" },
    { id: "cham-soc", ten: "Chăm sóc & sinh hoạt hằng ngày", ic: "🧴" }
  ],

  /* Sản phẩm MẪU. hoSo = Hồ sơ pháp lý (bắt buộc với mọi sản phẩm). */
  sanPham: [
    { id: "sp01", dm: "dinh-duong", ic: "🥛", ten: "Sữa bột dinh dưỡng ít đường (mẫu) 800g", dv: "hộp", gia: 420000, ncc: "Doanh nghiệp hội viên mẫu A",
      moTa: "Bổ sung năng lượng và đạm cho bữa phụ. Nên hỏi ý kiến bác sĩ nếu đang điều trị bệnh mạn tính.",
      hoSo: { loai: "Bản tự công bố sản phẩm", so: "Số mẫu: 01/MAU/2026", ghiChu: "" } },
    { id: "sp02", dm: "dinh-duong", ic: "🌾", ten: "Ngũ cốc nguyên hạt (mẫu) 500g", dv: "gói", gia: 165000, ncc: "Doanh nghiệp hội viên mẫu B",
      moTa: "Ngũ cốc rang xay, pha nước ấm dùng cho bữa sáng.",
      hoSo: { loai: "Bản tự công bố sản phẩm", so: "Số mẫu: 02/MAU/2026", ghiChu: "" } },
    { id: "sp03", dm: "dinh-duong", ic: "💊", ten: "Viên bổ sung canxi và vitamin D3 (mẫu) 60 viên", dv: "lọ", gia: 280000, ncc: "Doanh nghiệp hội viên mẫu A",
      moTa: "Thực phẩm bảo vệ sức khỏe. Thực phẩm này không phải là thuốc, không có tác dụng thay thế thuốc chữa bệnh.",
      hoSo: { loai: "Giấy tiếp nhận đăng ký bản công bố sản phẩm", so: "Số mẫu: 03/MAU/2026", ghiChu: "Nội dung quảng cáo cần được cơ quan có thẩm quyền xác nhận" } },
    { id: "sp04", dm: "thiet-bi", ic: "🩸", ten: "Máy đo huyết áp bắp tay (mẫu)", dv: "chiếc", gia: 890000, ncc: "Doanh nghiệp hội viên mẫu C",
      moTa: "Màn hình chữ số lớn, có giọng đọc kết quả. Kết quả chỉ để tham khảo, không thay chẩn đoán của bác sĩ.",
      hoSo: { loai: "Số lưu hành trang thiết bị y tế", so: "Số mẫu: 04/MAU/2026", ghiChu: "" } },
    { id: "sp05", dm: "thiet-bi", ic: "🌡️", ten: "Nhiệt kế điện tử đo trán (mẫu)", dv: "chiếc", gia: 350000, ncc: "Doanh nghiệp hội viên mẫu C",
      moTa: "Đo nhanh trong 1 giây, màn hình có đèn nền.",
      hoSo: { loai: "Số lưu hành trang thiết bị y tế", so: "Số mẫu: 05/MAU/2026", ghiChu: "" } },
    { id: "sp06", dm: "thiet-bi", ic: "🦯", ten: "Gậy chống 4 chân có đèn (mẫu)", dv: "chiếc", gia: 320000, ncc: "Doanh nghiệp hội viên mẫu D",
      moTa: "Điều chỉnh độ cao, đế cao su chống trơn.",
      hoSo: { loai: "Phiếu kiểm nghiệm chất lượng", so: "Số mẫu: 06/MAU/2026", ghiChu: "" } },
    { id: "sp07", dm: "duoc-lieu", ic: "🍵", ten: "Trà thảo mộc túi lọc (mẫu) 25 túi", dv: "hộp", gia: 95000, ncc: "Doanh nghiệp hội viên mẫu E",
      moTa: "Trà túi lọc từ thảo mộc trồng trong nước, dùng như đồ uống hằng ngày.",
      hoSo: { loai: "Bản tự công bố sản phẩm", so: "Số mẫu: 07/MAU/2026", ghiChu: "" } },
    { id: "sp08", dm: "duoc-lieu", ic: "🫚", ten: "Cao gừng nghệ (mẫu) 200g", dv: "lọ", gia: 210000, ncc: "Doanh nghiệp hội viên mẫu E",
      moTa: "Thực phẩm bảo vệ sức khỏe. Thực phẩm này không phải là thuốc, không có tác dụng thay thế thuốc chữa bệnh.",
      hoSo: { loai: "Giấy tiếp nhận đăng ký bản công bố sản phẩm", so: "Đang bổ sung", ghiChu: "Chưa đủ hồ sơ — chưa mở bán" }, tamNgung: true },
    { id: "sp09", dm: "cham-soc", ic: "🧦", ten: "Tất y khoa hỗ trợ tĩnh mạch (mẫu)", dv: "đôi", gia: 180000, ncc: "Doanh nghiệp hội viên mẫu D",
      moTa: "Chất liệu thoáng khí, nhiều cỡ.",
      hoSo: { loai: "Phiếu kiểm nghiệm chất lượng", so: "Số mẫu: 09/MAU/2026", ghiChu: "" } },
    { id: "sp10", dm: "cham-soc", ic: "🧴", ten: "Kem dưỡng ẩm da khô (mẫu) 100ml", dv: "tuýp", gia: 150000, ncc: "Doanh nghiệp hội viên mẫu B",
      moTa: "Mỹ phẩm dưỡng ẩm, dùng ngoài da.",
      hoSo: { loai: "Phiếu công bố sản phẩm mỹ phẩm", so: "Số mẫu: 10/MAU/2026", ghiChu: "" } }
  ]
};
