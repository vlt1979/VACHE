/* Dữ liệu mẫu cho bản trình diễn. Thay bằng dữ liệu thật của Hội khi triển khai. */
window.VACHE_SEED = {
  roles: {
    quan_tri:   { ten: "Quản trị hệ thống", mota: "Toàn quyền: tài khoản, phân quyền, cài đặt", mau: "#d0021b" },
    duyet_bai:  { ten: "Tổng biên tập (Duyệt bài)", mota: "Duyệt, trả lại và đăng bài lên trang web", mau: "#193c5a" },
    bien_tap:   { ten: "Biên tập viên", mota: "Viết bài, sửa bài của mình, gửi duyệt", mau: "#0f7a3a" },
    quan_ly_hv: { ten: "Quản lý hội viên", mota: "Thêm, sửa, duyệt hồ sơ hội viên trong đơn vị được giao", mau: "#a15c00" },
    xem:        { ten: "Chỉ xem", mota: "Xem báo cáo, không được sửa", mau: "#475569" }
  },
  permissions: [
    ["post.create",  "Viết bài mới"],
    ["post.edit_any","Sửa bài của người khác"],
    ["post.approve", "Duyệt / trả lại bài"],
    ["post.publish", "Đăng bài lên trang web"],
    ["media.upload", "Tải ảnh, tài liệu"],
    ["member.view",  "Xem danh sách hội viên"],
    ["member.edit",  "Thêm / sửa hội viên"],
    ["member.approve","Duyệt kết nạp hội viên"],
    ["member.fee",   "Xem & ghi nhận hội phí"],
    ["fee.policy",   "Sửa chính sách hội phí"],
    ["member.message","Gửi tin, nhắc phí hội viên"],
    ["report.view",  "Xem báo cáo, thống kê"],
    ["org.edit",     "Sửa cơ cấu tổ chức"],
    ["biz.edit",     "Sửa danh bạ doanh nghiệp"],
    ["user.manage",  "Quản lý tài khoản & phân quyền"],
    ["log.view",     "Xem nhật ký thao tác"],
    ["settings",     "Cài đặt hệ thống, AI"],
    ["tienich.doisoat",  "Xem đối soát Tiện ích Hội viên"]
  ],
  matrix: {
    quan_tri:   ["post.create","post.edit_any","post.approve","post.publish","media.upload","member.view","member.edit","member.approve","member.fee","fee.policy","member.message","report.view","org.edit","biz.edit","user.manage","log.view","settings","tienich.doisoat"],
    duyet_bai:  ["post.create","post.edit_any","post.approve","post.publish","media.upload","member.view","report.view","log.view"],
    bien_tap:   ["post.create","media.upload"],
    quan_ly_hv: ["member.view","member.edit","member.approve","member.fee","member.message","report.view","biz.edit"],
    xem:        ["member.view","report.view","log.view","tienich.doisoat"]
  },
  users: [
    { id: "u1", ten: "Văn phòng TW Hội", chucvu: "Quản trị hệ thống", role: "quan_tri", donvi: "Cơ quan TW Hội", sdt: "0868 871 676", active: true },
    { id: "u2", ten: "Tổng biên tập", chucvu: "Ban Truyền thông", role: "duyet_bai", donvi: "Cơ quan TW Hội", sdt: "", active: true },
    { id: "u3", ten: "Biên tập viên Tạp chí SKCĐ", chucvu: "Phóng viên", role: "bien_tap", donvi: "Tạp chí Sức khỏe Cộng đồng", sdt: "", active: true },
    { id: "u4", ten: "Thư ký Chi hội", chucvu: "Quản lý hội viên", role: "quan_ly_hv", donvi: "Chi hội Hà Nội", sdt: "", active: true },
    { id: "u5", ten: "Ban Kiểm tra", chucvu: "Theo dõi, giám sát", role: "xem", donvi: "Cơ quan TW Hội", sdt: "", active: true }
  ],
  loaiHoiVien: { "chinh-thuc": "Hội viên chính thức", "danh-du": "Hội viên danh dự", "lien-ket": "Hội viên liên kết" },
  chucDanh: { "lanh-dao": "Lãnh đạo Hội", "uv-tw": "Ủy viên TW Hội", "truong-vp": "Trưởng Văn phòng đại diện", "ct-chi-hoi": "Chủ tịch chi hội", "": "— Không có —" },
  donVi: [
    { id: "tw", ten: "Cơ quan TW Hội", loai: "Cơ quan TW", cha: "" },
    { id: "vp-hcm", ten: "VP đại diện tại TP Hồ Chí Minh", loai: "Văn phòng đại diện", cha: "tw" },
    { id: "lch-mb", ten: "Liên chi hội miền Bắc", loai: "Liên chi hội", cha: "tw" },
    { id: "ch-hn", ten: "Chi hội Hà Nội", loai: "Chi hội", cha: "lch-mb" },
    { id: "ch-hp", ten: "Chi hội Hải Phòng", loai: "Chi hội", cha: "lch-mb" },
    { id: "lch-mn", ten: "Liên chi hội miền Nam", loai: "Liên chi hội", cha: "vp-hcm" },
    { id: "ch-hcm", ten: "Chi hội TP Hồ Chí Minh", loai: "Chi hội", cha: "lch-mn" },
    { id: "tt-cssk", ten: "Trung tâm Chăm sóc sức khỏe cộng đồng", loai: "Trung tâm CSSK", cha: "tw" },
    { id: "tc-skcd", ten: "Tạp chí Sức khỏe Cộng đồng", loai: "Đơn vị trực thuộc", cha: "tw" }
  ],
  members: [
    { id: "HV0001", ten: "Nguyễn Văn An", chuThe: "ca-nhan", loai: "chinh-thuc", chucDanh: "lanh-dao", donVi: "tw", tinh: "Hà Nội", sdt: "0912 000 001", email: "", namSinh: 1952, ketNap: "2011-05-12", hoiPhi: "da-dong", trangThai: "hoat-dong" },
    { id: "HV0002", ten: "Trần Thị Bình", chuThe: "ca-nhan", loai: "chinh-thuc", chucDanh: "uv-tw", donVi: "tw", tinh: "Hà Nội", sdt: "0912 000 002", email: "", namSinh: 1958, ketNap: "2012-03-02", hoiPhi: "da-dong", trangThai: "hoat-dong" },
    { id: "HV0003", ten: "Lê Văn Cường", chuThe: "ca-nhan", loai: "chinh-thuc", chucDanh: "truong-vp", donVi: "vp-hcm", tinh: "TP Hồ Chí Minh", sdt: "0933 000 003", email: "cuong.le@example.com", namSinh: 1960, ketNap: "2014-08-20", hoiPhi: "chua-dong", trangThai: "hoat-dong" },
    { id: "HV0004", ten: "Phạm Thị Dung", chuThe: "ca-nhan", loai: "chinh-thuc", chucDanh: "ct-chi-hoi", donVi: "ch-hn", tinh: "Hà Nội", sdt: "0904 000 004", email: "", namSinh: 1956, ketNap: "2015-01-10", hoiPhi: "da-dong", trangThai: "hoat-dong" },
    { id: "HV0005", ten: "Hoàng Minh Đức", chuThe: "ca-nhan", loai: "danh-du", chucDanh: "", donVi: "tw", tinh: "Huế", sdt: "", email: "", namSinh: 1944, ketNap: "2016-11-18", hoiPhi: "mien", trangThai: "hoat-dong" },
    { id: "HV0006", ten: "Vũ Thị Hạnh", chuThe: "ca-nhan", loai: "chinh-thuc", chucDanh: "ct-chi-hoi", donVi: "ch-hp", tinh: "Hải Phòng", sdt: "0988 000 006", email: "hanh.vu@example.com", namSinh: 1945, ketNap: "2017-06-01", hoiPhi: "chua-dong", trangThai: "hoat-dong" },
    { id: "HV0007", ten: "Đặng Quốc Khánh", chuThe: "ca-nhan", loai: "chinh-thuc", chucDanh: "", donVi: "ch-hcm", tinh: "TP Hồ Chí Minh", sdt: "0909 000 007", email: "", namSinh: 1970, ketNap: "2019-09-09", hoiPhi: "da-dong", trangThai: "hoat-dong" },
    { id: "HV0008", ten: "Bùi Thị Lan", chuThe: "ca-nhan", loai: "chinh-thuc", chucDanh: "", donVi: "ch-hn", tinh: "Hà Nội", sdt: "0977 000 008", email: "", namSinh: 1965, ketNap: "2026-11-20", hoiPhi: "chua-dong", trangThai: "cho-duyet" },
    { id: "HV0009", ten: "Công ty Cổ phần Thương mại điện tử 5K MALL", chuThe: "to-chuc", loai: "lien-ket", chucDanh: "", donVi: "vp-hcm", tinh: "TP Hồ Chí Minh", sdt: "", email: "", namSinh: "", ketNap: "2024-04-15", hoiPhi: "da-dong", trangThai: "hoat-dong" },
    { id: "HV0010", ten: "Công ty TNHH Dược liệu Nhất Tâm", chuThe: "to-chuc", loai: "lien-ket", chucDanh: "", donVi: "ch-hn", tinh: "Hà Nội", sdt: "", email: "lienhe@example.com", namSinh: "", ketNap: "2024-07-01", hoiPhi: "chua-dong", trangThai: "hoat-dong" }
  ],
  businesses: [
    { ma: "59SKDN000000598", ten: "Công ty Cổ phần Thương mại điện tử 5K MALL", tinh: "Thành phố Hồ Chí Minh", daiDien: "Tạ Thị Minh Huệ", hoiVien: 1, web: "5kmall.vn" },
    { ma: "29SKDN000000575", ten: "Công ty CP Phát triển Thương mại và Dịch vụ Quốc tế HT Group Hà Nội", tinh: "Thành phố Hà Nội", daiDien: "Nguyễn Doãn Thị Hậu", hoiVien: 1, web: "" },
    { ma: "59SKDN000000557", ten: "Công ty TNHH Công nghệ Dược phẩm LYNA", tinh: "Thành phố Hồ Chí Minh", daiDien: "", hoiVien: 1, web: "" },
    { ma: "29SKDN000000556", ten: "Công ty TNHH Dược liệu Nhất Tâm", tinh: "Thành phố Hà Nội", daiDien: "Trịnh Hải Hà", hoiVien: 1, web: "nhattamvietnam.com" },
    { ma: "29SKDN000000545", ten: "Công ty Cổ phần Chăm sóc Sức khỏe và Sắc đẹp CRX", tinh: "Thành phố Hà Nội", daiDien: "Vũ Thị Ngọc", hoiVien: 1, web: "" },
    { ma: "29SKDN000000537", ten: "Công ty Cổ phần NASACO", tinh: "Thành phố Hà Nội", daiDien: "Bùi Thị Yến", hoiVien: 1, web: "" }
  ],
  /* Chính sách hội phí MẪU — Ban Thường vụ Hội quyết định số chính thức. */
  feePolicy: {
    nam: 2026, hanDong: "2026-12-31",
    muc: { "chinh-thuc": { "ca-nhan": 200000, "to-chuc": 2000000 }, "danh-du": { "ca-nhan": 0, "to-chuc": 0 }, "lien-ket": { "ca-nhan": 300000, "to-chuc": 5000000 } },
    mienGiam: [
      { id: "mg1", ten: "Hội viên từ 80 tuổi", kieu: "tuoi", gia: "80", pct: 50, bat: true },
      { id: "mg2", ten: "Chủ tịch chi hội", kieu: "chuc", gia: "ct-chi-hoi", pct: 30, bat: false }
    ],
    phiThanhLap: [
      { ten: "Thành lập Chi hội", tien: 5000000 },
      { ten: "Thành lập Trung tâm", tien: 20000000 },
      { ten: "Thành lập Viện", tien: 30000000 }
    ]
  },
  categories: ["Hoạt động Hội","Tin từ Hội","Tin Trung ương Hội","Sự kiện Hội","Thông báo","Sức khỏe cộng đồng","Giáo dục cộng đồng","Sức khỏe tinh thần","Sức khỏe và đời sống","Tin tức cộng đồng","Thời sự xã hội","Chi hội địa phương","Đơn vị trực thuộc","Văn bản Hội","Gương sáng cộng đồng","Thông tin tư vấn"]
};
