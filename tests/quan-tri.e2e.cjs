/* Kiểm thử đầu-cuối trang quản trị.
 * Chạy:  python3 -m http.server 8765   (tại thư mục gốc repo)
 *        node tests/quan-tri.e2e.cjs
 * Cần Playwright + Chromium. Ảnh chụp lưu vào thư mục SHOTS (mặc định ./.shots, đã gitignore).
 */
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8765/quan-tri/";
const SHOTS = process.env.SHOTS || ".shots/";
const fs = require("fs"); fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const ok = (cond, msg) => { console.log((cond ? "  ✔ " : "  ✘ ") + msg); if (!cond) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  const as = async (name) => { await p.goto(BASE); await p.evaluate(() => localStorage.clear()); await p.goto(BASE); await p.click(`text=${name}`); };
  const relogin = async (name) => { await p.click("#logout"); await p.click(`text=${name}`); };

  console.log("Biên tập viên: soạn bài, AI, chọn trợ lý, gửi duyệt");
  await as("Biên tập viên Tạp chí SKCĐ");
  await p.click("text=Viết bài mới");
  await p.fill("#title", "Hội thảo dinh dưỡng cho người cao tuổi");
  await p.click("#body");
  await p.keyboard.type("sáng ngày 30/11 , chi hội tổ chức hội thảo .sản phẩm này chữa khỏi tiểu đường 100%. hơn 150 hội viên tham dự và được tư vấn miễn phí bởi các bác sĩ.");
  await p.click(".ai-pick-btn");
  ok(await p.isVisible(".ai-pick-list"), "mở được danh sách trợ lý AI");
  ok((await p.$$(".ai-opt")).length === 3, "có 3 lựa chọn: Claude, ChatGPT, Gemini");
  await p.screenshot({ path: SHOTS + "ai-picker.png" });
  await p.click('[data-pv="gemini"]');
  ok((await p.textContent(".ai-pick-btn")).includes("Gemini"), "đã chọn Gemini");
  await p.click("[data-ai=chinh_ta]"); await p.waitForSelector("#aiUse:visible"); await p.click("#aiUse");
  ok((await p.textContent("#body")).startsWith("Sáng ngày 30/11, chi hội"), "sửa chính tả (chế độ thử) áp dụng vào bài");
  await p.click("[data-ai=kiem_tra]"); await p.waitForFunction(() => !document.querySelector("#aiOut").textContent.includes("⏳"));
  ok((await p.textContent("#aiOut")).includes("chữa khỏi"), "kiểm tra trước khi đăng bắt được “chữa khỏi”");
  await p.click("#submit"); await p.click("#ok");
  ok(p.url().endsWith("#/bai-viet"), "gửi duyệt xong quay về danh sách");

  console.log("Tổng biên tập: duyệt & trả lại");
  await relogin("Tổng biên tập");
  await p.click('a[href="#/duyet"]'); await p.waitForSelector("[data-ok]");
  ok((await p.$$("[data-ok]")).length === 2, "có 2 bài chờ duyệt");
  await p.click("[data-ok] >> nth=0"); await p.click("#ok");
  await p.click("[data-rej] >> nth=0"); await p.fill("#note", "Bỏ câu quảng cáo."); await p.click("#ok"); await p.waitForFunction(() => !document.querySelector("[data-ok]"));
  ok((await p.$$("[data-ok]")).length === 0, "đã xử lý hết hàng chờ");

  console.log("Thư ký chi hội: phạm vi hội viên & quyền");
  await relogin("Thư ký Chi hội");
  await p.click('a[href="#/hoi-vien"]'); await p.waitForSelector("#tbl tbody tr");
  ok((await p.$$("#tbl tbody tr")).length === 3, "chỉ thấy 3 hội viên thuộc Chi hội Hà Nội");
  await p.click("#add"); await p.fill("#ten", "Ngô Thị Mai"); await p.click("#ok");
  ok((await p.$$("#tbl tbody tr")).length === 4, "thêm hội viên mới");
  await p.goto(BASE + "#/phan-quyen");
  ok((await p.textContent("#main")).includes("chưa được cấp quyền"), "bị chặn ở trang Phân quyền");

  console.log("Quản trị: phân quyền, nhật ký, cài đặt AI");
  await relogin("Văn phòng TW Hội");
  await p.click('a[href="#/phan-quyen"]'); await p.waitForSelector(".matrix input");
  ok((await p.$$(".matrix input")).length === 18 * 5, "ma trận 18 quyền × 5 vai trò");
  ok(await p.isVisible('#side a[data-ext="doi-soat-tienich"]'), "menu quản trị có mục Đối soát Tiện ích");

  console.log("03 · Chính sách hội phí");
  await p.click('a[href="#/hoi-phi"]'); await p.waitForSelector("#saveP");
  ok((await p.textContent("#main")).includes("Hội viên từ 80 tuổi"), "có diện miễn giảm theo tuổi");
  await p.fill("#m-chinh-thuc-ca-nhan", "250000");
  await p.click("#saveP"); await p.click("#ok"); await p.waitForSelector("#saveP");
  ok((await p.inputValue("#m-chinh-thuc-ca-nhan")).replace(/\D/g, "") === "250000", "lưu mức hội phí mới");
  ok((await p.textContent("#main")).includes("125.000"), "hội viên 81 tuổi được giảm 50% (125.000 đ)");
  await p.screenshot({ path: SHOTS + "hoi-phi.png", fullPage: true });

  console.log("Nhắc phí ngay trên danh sách hội viên");
  await p.click('a[href="#/hoi-vien"]'); await p.waitForSelector("#tbl tbody tr");
  const sms = await p.getAttribute('a.cbtn.sms[data-nhac="HV0006"]', "href");
  ok(sms && sms.startsWith("sms:0988000006") && decodeURIComponent(sms).includes("125.000"), "nút Tin nhắn cạnh hội viên chưa đóng, tin có đúng số tiền");
  ok(!!(await p.$('a.cbtn.zalo[href="https://zalo.me/0988000006"]')), "nút Zalo mở đúng số điện thoại");
  ok(!!(await p.$('a.cbtn.mail[data-nhac="HV0006"]')), "nút Email khi hội viên có email");
  await p.click("#chonNo");
  const nChon = await p.$$eval("[data-chon]:checked", (x) => x.length);
  ok(nChon === 3, "tick hàng loạt: chọn đúng 3 người đang hoạt động chưa đóng phí (có " + nChon + ")");
  await p.screenshot({ path: SHOTS + "nhac-phi-danh-sach.png" });
  await p.click("#nhacChon"); await p.waitForSelector("#guiTuDong");
  ok((await p.inputValue("#mau")).includes("{sotien}"), "có tin nhắn soạn sẵn");
  ok((await p.$$(".nhac-row")).length === 3, "hộp nhắc phí liệt kê 3 người, mỗi người một tin riêng");
  await p.screenshot({ path: SHOTS + "nhac-phi-hang-loat.png" });
  await p.click("#guiTuDong"); await p.click("#ok"); await p.waitForSelector("#tbl tbody tr");
  ok((await p.$$(".nhac-ok")).length === 3, "ghi nhận “Đã nhắc” cho 3 người");

  console.log("05 · Liên lạc & nhắc phí");
  await p.click('a[href="#/lien-lac"]'); await p.waitForSelector("#send");
  ok((await p.textContent("#prev")).includes("250.000"), "xem trước tin có số tiền riêng từng người");
  await p.click("#send"); await p.click("#ok"); await p.waitForSelector("#send");
  ok((await p.$$("table.tbl tbody tr")).length === 2, "lịch sử ghi 2 lần gửi (nhắc hàng loạt + gửi tin)");
  await p.screenshot({ path: SHOTS + "lien-lac.png", fullPage: true });

  console.log("07 · Báo cáo & thống kê");
  await p.click('a[href="#/bao-cao"]'); await p.waitForSelector("#rpTbl");
  ok((await p.$$(".hb-row")).length > 5, "có biểu đồ hội viên & hội phí");
  await p.screenshot({ path: SHOTS + "bao-cao.png", fullPage: true });
  await p.selectOption("#dv", "ch-hn");
  ok((await p.textContent("#rpTbl tbody tr")).includes("Chi hội Hà Nội"), "lọc báo cáo theo Chi hội Hà Nội");
  await p.click('a[href="#/nhat-ky"]'); await p.waitForSelector("h1:has-text('Nhật ký')");
  ok((await p.$$("tbody tr")).length > 5, "nhật ký có ghi thao tác");
  await p.click('a[href="#/cai-dat"]'); await p.waitForSelector("h1:has-text('Cài đặt')");
  ok(await p.isVisible(".ai-pick-btn"), "có ô chọn trợ lý mặc định ở Cài đặt");
  ok((await p.getAttribute('#side a[data-ext="tien-ich"]', "href")) === "../tien-ich/", "chưa chọn tên miền: nút mở bản trình diễn");
  await p.fill("#tiDomain", "tienich.suckhoecongdong.net.vn"); await p.click("#saveTI");
  ok((await p.getAttribute('#side a[data-ext="tien-ich"]', "href")) === "https://tienich.suckhoecongdong.net.vn/", "nút “Mở Trang Tiện ích” đi tới tên miền Hội chọn");
  await p.fill("#tiDomain", "khong hop le"); await p.click("#saveTI");
  ok((await p.textContent(".toast")).includes("chưa đúng dạng"), "báo lỗi khi tên miền sai dạng");
  await p.fill("#tiDomain", ""); await p.click("#saveTI");
  await p.screenshot({ path: SHOTS + "cai-dat.png", fullPage: true });

  const mob = await b.newPage({ viewport: { width: 390, height: 844 } });
  await mob.goto(BASE);
  ok((await mob.evaluate(() => document.documentElement.scrollWidth)) <= 390, "điện thoại: không cuộn ngang");

  ok(errs.length === 0, "không có lỗi JavaScript" + (errs.length ? ": " + errs.join(" | ") : ""));
  await b.close();
  console.log(failed ? `\n${failed} kiểm tra THẤT BẠI` : "\nTất cả kiểm tra đạt");
  process.exit(failed ? 1 : 0);
})();
