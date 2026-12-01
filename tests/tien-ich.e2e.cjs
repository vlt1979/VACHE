/* Kiểm thử đầu-cuối Trang Tiện ích Hội viên VACHE (bản trình diễn).
 * Chạy:  python3 -m http.server 8765   (tại thư mục gốc repo)
 *        node tests/tien-ich.e2e.cjs
 * Cần Playwright + Chromium. Ảnh chụp lưu vào thư mục SHOTS (mặc định ./.shots, đã gitignore).
 */
const { chromium } = require("playwright");
const ROOT = process.env.ROOT || "http://localhost:8765/";
const CHO = ROOT + "tien-ich/", QT = ROOT + "quan-tri/";
const SHOTS = process.env.SHOTS || ".shots/";
const fs = require("fs"); fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const ok = (cond, msg) => { console.log((cond ? "  ✔ " : "  ✘ ") + msg); if (!cond) failed++; };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  const toast = async () => (await p.textContent(".toast")) || "";
  const text = async (s = "body") => (await p.textContent(s)) || "";
  const loginHV = async (ma) => { await p.goto(CHO + "#/hoi-vien"); await p.fill("#ma", ma); await p.click("#login"); await p.waitForSelector("#myCode"); };
  const logoutHV = async () => { await p.goto(CHO + "#/hoi-vien"); await p.click("#logout"); };

  console.log("Trang chủ Tiện ích (khách)");
  await p.goto(CHO); await p.evaluate(() => localStorage.clear()); await p.goto(CHO);
  ok((await p.$$(".cats .chip")).length === 5, "có 4 danh mục + Tất cả");
  ok((await p.$$(".pcard")).length === 10, "có 10 sản phẩm mẫu");
  const c1 = await text('[data-sp="sp01"]');
  ok(c1.includes("420.000đ") && c1.includes("395.000đ") && c1.includes("Giá hội viên"), "hiện giá niêm yết và giá hội viên");
  ok(c1.includes("Sản phẩm của doanh nghiệp hội viên"), "ghi “Sản phẩm của doanh nghiệp hội viên”");
  const home = await text();
  ok(!/khuyên dùng|VACHE chứng nhận/i.test(home), "không có nhãn “khuyên dùng / chứng nhận”");
  ok(/1 tầng/.test(home) && /phí gia nhập/.test(home) && /ký quỹ/.test(home) && /không trực tiếp kinh doanh/.test(home), "chân trang ghi rõ ranh giới pháp lý");
  ok(!home.includes("14%") && !/\d+%\s*(cho )?(công ty|nền tảng)/i.test(home), "giao diện công khai không lộ tỷ lệ của nền tảng");
  ok(!/\bchợ\b|\bsàn\b/i.test(home) && home.includes("Trang Tiện ích Hội viên"), "ngôn từ: “Trang Tiện ích Hội viên”, không dùng “chợ / sàn”");
  await p.fill("#q", "may do"); await p.waitForFunction(() => document.querySelectorAll(".pcard").length === 1);
  ok((await text("#plist")).includes("Máy đo huyết áp"), "tìm kiếm không dấu ra đúng sản phẩm");
  await p.fill("#q", ""); await p.waitForFunction(() => document.querySelectorAll(".pcard").length === 10);
  ok(await p.evaluate(() => getComputedStyle(document.querySelector("#plist")).gridTemplateColumns.split(" ").length === 2), "điện thoại: lưới sản phẩm 2 cột");
  await p.click('[data-dm="thiet-bi"]');
  ok((await p.$$(".pcard")).length === 3, "lọc theo danh mục Thiết bị y tế gia đình");
  ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390, "điện thoại: không cuộn ngang");
  await p.screenshot({ path: SHOTS + "tien-ich-trang-chu.png", fullPage: true });

  console.log("Hồ sơ pháp lý trên mọi sản phẩm");
  const ids = await p.evaluate(() => window.CHO_CONFIG.sanPham.map((x) => x.id));
  let allHoSo = true;
  for (const id of ids) { await p.goto(CHO + "#/sp/" + id); await p.waitForSelector("#hoso"); if (!(await text("#hoso")).includes("Hồ sơ pháp lý")) allHoSo = false; }
  ok(allHoSo, "cả " + ids.length + " sản phẩm đều có ô “Hồ sơ pháp lý”");
  await p.goto(CHO + "#/sp/sp08");
  ok(await p.isVisible("text=tạm ngừng bán"), "sản phẩm thiếu hồ sơ bị tạm ngừng bán");

  console.log("Hội viên đăng nhập → giá hội viên, mã giới thiệu");
  await p.goto(CHO + "#/hoi-vien"); await p.fill("#ma", "HV0008"); await p.click("#login");
  ok((await toast()).includes("chờ duyệt"), "hồ sơ chờ duyệt chưa được giá hội viên");
  await loginHV("HV0007");
  ok((await text("#myCode")).trim() === "HV0007", "mã giới thiệu = mã hội viên");
  ok((await p.inputValue("#refLink")).endsWith("?gt=HV0007"), "đường dẫn giới thiệu chứa mã hội viên");
  await p.goto(CHO + "#/cho");
  await p.click('[data-mode="si"]');
  ok((await toast()).includes("chưa được mua sỉ"), "hội viên thường không được mua sỉ");
  await p.click('[data-dm=""]'); await p.click('[data-add="sp01"]');
  await p.goto(CHO + "#/gio");
  ok((await text("#total")).includes("395.000đ"), "giỏ hàng tính giá hội viên");
  await p.fill("#gt", "HV0007"); await p.click("#gtApply");
  ok((await toast()).includes("chính mình"), "không cho dùng mã của chính mình");
  await p.fill("#gt", "HV0004"); await p.click("#gtApply"); await p.waitForSelector("#gtOk");
  ok((await text("#gtOk")).includes("Phạm Thị Dung"), "áp dụng mã giới thiệu HV0004");
  await p.click("#toPay");
  ok(!!(await p.waitForSelector("#qr")), "hiện mã VietQR minh họa");
  ok((await text("#qr")).includes("KHÔNG CHUYỂN TIỀN"), "mã QR ghi rõ chỉ minh họa");
  await p.screenshot({ path: SHOTS + "tien-ich-thanh-toan.png", fullPage: true });
  await p.fill("#dc", "Số 1, phường Mẫu, TP Hồ Chí Minh");
  await p.click("#confirm"); await p.click("#ok"); await p.waitForSelector("#orderId");
  ok((await text("#earned")).includes("39 điểm"), "đặt hàng xong được cộng 39 điểm");
  await p.goto(CHO + "#/hoi-vien");
  ok((await text("#diem")).includes("99 điểm"), "tổng điểm = điểm đơn mẫu + đơn mới");
  ok((await text("#hpStatus")).includes("đã đóng đủ"), "hội viên đã đóng hội phí: giữ điểm cho năm sau");
  await logoutHV();

  console.log("Điểm thưởng trừ hội phí");
  await loginHV("HV0006");
  ok((await text("#diem")).includes("110 điểm"), "HV0006 có 110 điểm từ đơn mẫu");
  await p.click("#useDiem"); await p.click("#ok"); await p.waitForSelector("#conLai");
  ok((await text("#conLai")).includes("218.000đ"), "trừ 22.000đ, còn phải đóng 218.000đ");
  ok((await text("#diem")).includes("0 điểm"), "điểm đã dùng hết");

  console.log("Mua sỉ theo bảng giá số lượng");
  await p.goto(CHO + "#/cho"); await p.click('[data-mode="si"]');
  ok(await p.isVisible('[data-mode="si"].on'), "người phụ trách chi hội được mua sỉ");
  await p.goto(CHO + "#/sp/sp02");
  ok((await text(".tiers")).includes("Từ 50 gói"), "có bảng giá sỉ theo số lượng");
  await p.fill("#sl", "50"); await p.click("#add");
  await p.goto(CHO + "#/gio");
  ok((await text("#total")).includes("7.000.000đ"), "50 gói × 140.000đ (bậc giảm 15%)");
  await p.selectOption("#dvm", "Chi hội");
  await p.click("#toPay"); await p.check('[name=pm][value=cod]'); await p.waitForSelector("#qr", { state: "detached" });
  await p.click("#confirm"); await p.click("#ok"); await p.waitForSelector("#orderId");
  ok(true, "đặt đơn sỉ trả khi nhận hàng");
  await logoutHV();

  console.log("Đường dẫn giới thiệu");
  await p.goto(CHO + "?gt=HV0003#/cho");
  ok((await text()).includes("Lê Văn Cường"), "mở Trang Tiện ích qua ?gt=HV0003 tự áp mã giới thiệu");

  console.log("Đối soát Tiện ích (cần quyền trang quản trị)");
  await p.goto(CHO + "#/doi-soat");
  ok(await p.isVisible("#denied"), "chưa đăng nhập quản trị thì bị chặn");
  await p.setViewportSize({ width: 1366, height: 900 });
  await p.goto(QT); await p.click("text=Văn phòng TW Hội");
  await p.click('#side a[data-ext="doi-soat-tienich"]'); await p.waitForSelector("#kpi");
  ok(p.url().includes("/tien-ich/#/doi-soat"), "menu quản trị mở màn Đối soát Tiện ích");
  await p.click('[data-ky="tat-ca"]'); await p.waitForSelector("#tblQuy");
  ok((await p.textContent("#rateBox")).includes("Chưa nhập tỷ lệ"), "repo không chứa tỷ lệ: chưa nhập thì báo rõ");
  const RT = { le: { gioiThieu: 10, quyTW: 3, quyChiHoi: 2, nenTang: 14 }, si: { gioiThieu: 2, quyTW: 1, quyChiHoi: 1, nenTang: 8 } }; // tỷ lệ thử, chỉ dùng trong kiểm thử
  for (const md of ["le", "si"]) for (const [k, v] of Object.entries(RT[md])) await p.fill(`#r-${md}-${k}`, String(v));
  await p.click("#saveRates"); await p.click("#ok"); await p.waitForFunction(() => document.querySelector("#rateBox").textContent.includes("Đang dùng"));
  ok(true, "nhập tỷ lệ ở màn Đối soát, lưu trên máy"); await p.click('[data-ky="tat-ca"]'); await p.waitForSelector("#tblQuy");
  const calc = await p.evaluate((RT) => {
    const o = JSON.parse(localStorage.getItem("vache-tienich-v1")).orders;
    const part = (x, k) => Math.round(x.lines.reduce((s, l) => s + (x.mode === "le" ? l.giaNY : l.gia) * l.sl * RT[x.mode][k] / 100, 0));
    return { n: o.length, quy: o.reduce((s, x) => s + part(x, "quyTW") + part(x, "quyChiHoi"), 0), hh: o.filter((x) => x.gt === "HV0004").reduce((s, x) => s + part(x, "gioiThieu"), 0) };
  }, RT);
  ok(!(await p.evaluate(() => Object.keys(window.CHO_CONFIG).includes("phanChia"))), "tệp cấu hình công khai không có tỷ lệ phân chia");
  ok((await text("#kN")).trim() === String(calc.n) && calc.n === 9, "đếm đủ 9 đơn (7 mẫu + 2 mới)");
  ok((await text("#tongQuy")).includes(calc.quy.toLocaleString("vi-VN")), "tổng Quỹ VACHE khớp với từng đơn");
  ok((await text("#tblQuy")).includes("Chi hội Hải Phòng") && (await text("#tblQuy")).includes("Quỹ Trung ương Hội"), "phần trích theo TW và từng chi hội");
  ok((await text('[data-ref="HV0004"]')).includes(calc.hh.toLocaleString("vi-VN")), "hoa hồng 1 tầng của người giới thiệu HV0004");
  ok(await p.isVisible("#internal"), "tỷ lệ nội bộ chỉ hiện ở màn Đối soát");
  // Thử đổi cấu hình: tỷ lệ đọc từ config.js
  ok((await text("#internal")).includes("14%"), "tỷ lệ lấy từ cấu hình (nền tảng 14% bán lẻ)");
  await p.screenshot({ path: SHOTS + "tien-ich-doi-soat.png", fullPage: true });

  console.log("Nhật ký minh bạch trong trang quản trị");
  await p.click("#toAdmin"); await p.goto(QT + "#/nhat-ky"); await p.waitForSelector("h1:has-text('Nhật ký')");
  const lg = await text("#main");
  ok(lg.includes("Tiện ích: Đặt hàng") && lg.includes("Tiện ích: Trừ hội phí bằng điểm"), "thao tác ở Trang Tiện ích được ghi vào Nhật ký quản trị");

  console.log("Quyền: Biên tập viên không thấy Đối soát");
  await p.click("#logout"); await p.click("text=Biên tập viên Tạp chí SKCĐ");
  ok(!(await p.isVisible('#side a[data-ext="doi-soat-tienich"]')), "Biên tập viên không có mục Đối soát Tiện ích");
  await p.goto(CHO + "#/doi-soat");
  ok(await p.isVisible("#denied"), "Biên tập viên mở thẳng đường dẫn cũng bị chặn");

  ok(errs.length === 0, "không có lỗi JavaScript" + (errs.length ? ": " + errs.join(" | ") : ""));
  await b.close();
  console.log(failed ? `\n${failed} kiểm tra THẤT BẠI` : "\nTất cả kiểm tra đạt");
  process.exit(failed ? 1 : 0);
})();
