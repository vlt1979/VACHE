/* Trang Tiện ích Hội viên VACHE — BẢN TRÌNH DIỄN chạy trên trình duyệt.
 * - Dữ liệu hội viên lấy từ trang quản trị (cùng trình duyệt) hoặc dữ liệu mẫu quan-tri/seed.js.
 * - Đơn hàng, điểm, thanh toán chỉ là mô phỏng, lưu trong localStorage. Không có tiền thật.
 * - Tỷ lệ phân chia nằm ở tien-ich/config.js. Tỷ lệ của nền tảng chỉ hiện ở màn Đối soát (cần quyền tienich.doisoat).
 */
(function () {
  "use strict";
  const SEED = window.VACHE_SEED, C = window.CHO_CONFIG;
  const KEY = "vache-tienich-v1", ADMIN_KEY = "vache-admin-v1", RATE_KEY = "vache-tienich-tyle";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const vnd = (n) => Math.round(n || 0).toLocaleString("vi-VN") + "đ";
  const r1000 = (n) => Math.round(n / 1000) * 1000;
  const fmtDate = (t) => new Date(t).toLocaleDateString("vi-VN") + " " + new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  const pct = (x) => (x * 100).toLocaleString("vi-VN") + "%";
  const year = () => new Date().getFullYear();

  /* ================= Dữ liệu trang quản trị (dùng chung) ================= */
  const readAdmin = () => { try { return JSON.parse(localStorage.getItem(ADMIN_KEY)); } catch (e) { return null; } };
  const writeAdmin = (A) => { try { localStorage.setItem(ADMIN_KEY, JSON.stringify(A)); } catch (e) { /* bỏ qua */ } };
  const members = () => readAdmin()?.members || SEED.members;
  const donViList = () => readAdmin()?.donVi || SEED.donVi;
  const member = (id) => members().find((m) => m.id === String(id || "").trim().toUpperCase());
  const donViName = (id) => donViList().find((d) => d.id === id)?.ten || "Cơ quan TW Hội";
  const adminUser = () => { const A = readAdmin(); return A && A.session ? A.users.find((u) => u.id === A.session) : null; };
  /* Quyền xem Đối soát lấy từ phân quyền của trang quản trị */
  const canAdmin = (p) => { const A = readAdmin(), u = adminUser(); return !!u && (A.matrix[u.role] || SEED.matrix[u.role] || []).includes(p); };

  /* ================= Trạng thái Trang Tiện ích ================= */
  const fresh = () => ({ session: null, cart: [], mode: "le", donViMua: "", gt: "", orders: [], diemDung: [], hoiPhiDaDong: {}, log: [] });
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S) { S = fresh(); S.needSeed = true; } // đơn mẫu được tạo ở cuối tệp, khi mọi hàm đã sẵn sàng
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Bộ nhớ trình duyệt đã đầy."); } }
  /* Nhật ký minh bạch: trang quản trị (mục Nhật ký) đọc và gộp nhật ký này. */
  function log(action, detail) {
    const who = me()?.ten || adminUser()?.ten || "Khách";
    S.log.unshift({ t: Date.now(), user: who, action: "Tiện ích: " + action, detail: detail || "" }); S.log = S.log.slice(0, 500); save();
  }
  const me = () => (S.session ? member(S.session) : null);
  const active = (m) => !!m && m.trangThai === "hoat-dong";
  const canSi = (m) => active(m) && ((C.muaSi.toChuc && m.chuThe === "to-chuc") || C.muaSi.chucDanh.includes(m.chucDanh));

  /* ================= Giá & phân chia ================= */
  const sp = (id) => C.sanPham.find((p) => p.id === id);
  const giaHoiVien = (p) => r1000(p.gia * (1 - C.uuDaiHoiVien));
  const bacSi = (sl) => [...C.bacGiaSi].reverse().find((b) => sl >= b.tu) || null;
  const giaSi = (p, sl) => { const b = bacSi(sl); return b ? r1000(p.gia * (1 - b.giam)) : null; };
  const minSl = () => (S.mode === "si" ? C.bacGiaSi[0].tu : 1);
  function giaDong(p, sl, mode, buyer) {
    if (mode === "si") return giaSi(p, sl);
    return active(buyer) ? giaHoiVien(p) : p.gia;
  }
  /* Tỷ lệ phân chia KHÔNG nằm trong repo công khai: nhập ở màn Đối soát, chỉ lưu trong trình duyệt này. */
  const RATE_FIELDS = [["gioiThieu", "Hoa hồng người giới thiệu (1 tầng)"], ["quyTW", "Quỹ VACHE — Trung ương"], ["quyChiHoi", "Quỹ VACHE — chi hội của người mua"], ["nenTang", "Công ty đối tác vận hành"]];
  const zeroRates = () => ({ le: { gioiThieu: 0, quyTW: 0, quyChiHoi: 0, nenTang: 0 }, si: { gioiThieu: 0, quyTW: 0, quyChiHoi: 0, nenTang: 0 } });
  function rates() { try { const r = JSON.parse(localStorage.getItem(RATE_KEY)); if (r && r.le && r.si) return r; } catch (e) { /* bỏ qua */ } return null; }
  /* Tách một đơn thành các phần theo tỷ lệ hiện hành (bán lẻ: trên giá niêm yết; bán sỉ: trên giá sỉ thực trả). */
  const tachOf = (o) => tach(o.lines, o.mode, o.gt);
  function tach(lines, mode, gt) {
    const R = (rates() || zeroRates())[mode], out = { uuDai: 0, gioiThieu: 0, quyTW: 0, quyChiHoi: 0, nenTang: 0 };
    lines.forEach((l) => {
      const base = mode === "le" ? l.giaNY * l.sl : l.gia * l.sl;
      if (mode === "le") out.uuDai += l.giaNY * l.sl - l.gia * l.sl;
      if (gt) out.gioiThieu += base * R.gioiThieu;
      out.quyTW += base * R.quyTW; out.quyChiHoi += base * R.quyChiHoi; out.nenTang += base * R.nenTang;
    });
    Object.keys(out).forEach((k) => out[k] = Math.round(out[k]));
    return out;
  }
  function makeOrder({ buyerId, cart, mode, gt, tt, donViMua, t, demo }) {
    const buyer = member(buyerId);
    const lines = cart.map((c) => { const p = sp(c.id); return { id: p.id, ten: p.ten, sl: c.sl, giaNY: p.gia, gia: giaDong(p, c.sl, mode, buyer) }; });
    const tong = lines.reduce((s, l) => s + l.gia * l.sl, 0);
    const o = {
      id: "DH" + String(S.orders.length + 1).padStart(4, "0"), t: t || Date.now(), hv: buyer ? buyer.id : "", ten: buyer ? buyer.ten : "Khách (chưa đăng nhập)",
      donVi: buyer ? buyer.donVi : "tw", mode, donViMua: donViMua || "", gt: gt || "", tt, lines, tong,
      diem: active(buyer) ? Math.floor(tong / C.diem.moiDong) : 0, demo: !!demo
    };
    S.orders.push(o); return o;
  }
  function seedOrders() {
    const d = (n) => Date.now() - n * 864e5;
    [
      { buyerId: "HV0002", cart: [{ id: "sp01", sl: 2 }, { id: "sp04", sl: 1 }], mode: "le", gt: "HV0004", tt: "vietqr", t: d(1) },
      { buyerId: "HV0006", cart: [{ id: "sp04", sl: 1 }, { id: "sp03", sl: 1 }], mode: "le", gt: "HV0004", tt: "cod", t: d(2) },
      { buyerId: "HV0007", cart: [{ id: "sp07", sl: 3 }, { id: "sp09", sl: 2 }], mode: "le", gt: "HV0003", tt: "vietqr", t: d(3) },
      { buyerId: "", cart: [{ id: "sp05", sl: 1 }], mode: "le", gt: "HV0007", tt: "cod", t: d(4) },
      { buyerId: "HV0004", cart: [{ id: "sp02", sl: 50 }], mode: "si", gt: "", tt: "vietqr", donViMua: "Chi hội Hà Nội", t: d(5) },
      { buyerId: "HV0009", cart: [{ id: "sp05", sl: 100 }], mode: "si", gt: "HV0003", tt: "vietqr", donViMua: "Doanh nghiệp hội viên", t: d(35) },
      { buyerId: "HV0001", cart: [{ id: "sp10", sl: 2 }, { id: "sp02", sl: 2 }], mode: "le", gt: "", tt: "cod", t: d(40) }
    ].forEach((x) => makeOrder({ ...x, demo: true }));
  }
  const diemCua = (id) => S.orders.filter((o) => o.hv === id).reduce((s, o) => s + o.diem, 0) - S.diemDung.filter((x) => x.hv === id).reduce((s, x) => s + x.diem, 0);
  const hoiPhiTruBangDiem = (id) => S.diemDung.filter((x) => x.hv === id && x.nam === year()).reduce((s, x) => s + x.tien, 0);
  const hoiPhiStatus = (m) => S.hoiPhiDaDong[m.id] === year() ? "da-dong" : m.hoiPhi;

  /* ================= Thành phần giao diện ================= */
  let toastT;
  function toast(msg) {
    let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.remove("hidden"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add("hidden"), 4200);
  }
  function confirmBox(text, okLabel = "Đồng ý") {
    return new Promise((res) => {
      const bg = document.createElement("div"); bg.className = "modal-bg";
      bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h2>Xin xác nhận</h2><p>${esc(text)}</p><div class="row end"><button class="btn gray" id="no">Không</button><button class="btn" id="ok">${esc(okLabel)}</button></div></div>`;
      document.body.appendChild(bg);
      $("#ok", bg).onclick = () => { bg.remove(); res(true); }; $("#no", bg).onclick = () => { bg.remove(); res(false); };
      $("#ok", bg).focus();
    });
  }
  const LEGAL = `<div class="legal-foot" id="legalFoot">⚖️ <b>Nền tảng do ${esc(C.donViVanHanh)} vận hành.</b> Hội VACHE là tổ chức xã hội – nghề nghiệp, <b>không trực tiếp kinh doanh</b>; Hội chỉ nhận phí hợp tác vào Quỹ Hội, công khai hằng tháng.
    Hoa hồng giới thiệu <b>chỉ 1 tầng</b> · <b>Không</b> phí gia nhập · <b>Không</b> ký quỹ · <b>Không</b> thưởng khi rủ người khác tham gia.
    Sản phẩm là <b>sản phẩm của doanh nghiệp hội viên</b>, Hội không bảo chứng chất lượng sản phẩm. <a href="#/quy-dinh">Xem quy định</a></div>`;
  function shell(route, html, wide) {
    const n = S.cart.reduce((s, c) => s + c.sl, 0), u = me();
    const nav = [["cho", "🏠", "Tiện ích"], ["gio", "🛒", "Giỏ hàng"], ["hoi-vien", "👤", u ? "Của tôi" : "Đăng nhập"], ["quy-dinh", "⚖️", "Quy định"]];
    const navLinks = nav.map(([id, ic, lb]) => `<a href="#/${id}" class="${route === id ? "on" : ""}"><span class="ic">${ic}</span>${lb}${id === "gio" && n ? `<span class="badge cart-count">${n}</span>` : ""}</a>`).join("");
    document.body.innerHTML = `<div class="demo-bar">Bản trình diễn — sản phẩm, giá và thanh toán đều là mẫu</div>
      <header class="ctop ${wide ? "wide" : ""}"><div class="in"><img src="../brand/vache-logo-128.webp" alt="Logo VACHE">
        <div><div class="t1">Trang Tiện ích Hội viên VACHE</div><div class="t2">${u ? "Xin chào " + esc(u.ten) : "Sản phẩm của doanh nghiệp hội viên"}</div></div><div class="sp"></div>
        <nav class="hnav" aria-label="Điều hướng Trang Tiện ích (máy tính)">${navLinks}</nav>
        ${adminUser() ? `<a class="iconbtn" href="../quan-tri/" id="toAdmin">⚙️ Quản trị</a>` : ""}</div></header>
      <main class="app ${wide ? "wide" : ""}" id="main">${html}${LEGAL}</main>
      <nav class="bnav" aria-label="Điều hướng Trang Tiện ích"><div class="in">${navLinks}</div></nav>`;
    window.scrollTo(0, 0);
    return $("#main");
  }
  function priceHtml(p) {
    if (S.mode === "si") { const b = C.bacGiaSi; return `<div class="price"><span class="hv">${vnd(giaSi(p, b[0].tu))}</span><span class="lb">Sỉ từ ${b[0].tu} ${esc(p.dv)}</span><span class="ny cut">Niêm yết ${vnd(p.gia)}</span></div>`; }
    const u = me();
    return `<div class="price"><span class="hv">${vnd(giaHoiVien(p))}</span><span class="lb">Giá hội viên</span><span class="ny ${active(u) ? "cut" : ""}">Niêm yết ${vnd(p.gia)}</span></div>`;
  }
  function addToCart(id, sl) {
    const p = sp(id); if (!p || p.tamNgung) return;
    sl = Math.max(sl || minSl(), minSl());
    const c = S.cart.find((x) => x.id === id); if (c) c.sl += sl; else S.cart.push({ id, sl });
    save(); log("Thêm vào giỏ", p.ten + " × " + sl); toast("Đã thêm vào giỏ: " + p.ten);
    const b = $$(".cart-count"), n = S.cart.reduce((s, x) => s + x.sl, 0);
    if (b.length) b.forEach((x) => x.textContent = n); else render();
  }
  function setMode(mode) {
    if (mode === "si" && !canSi(me())) { toast(me() ? "Tài khoản này chưa được mua sỉ. Mua sỉ dành cho người phụ trách Chi hội, Trung tâm CSSK, doanh nghiệp hội viên." : "Xin đăng nhập mã hội viên để mua sỉ."); return false; }
    S.mode = mode; if (mode === "si") S.cart.forEach((c) => c.sl = Math.max(c.sl, C.bacGiaSi[0].tu));
    save(); log("Đổi chế độ mua", mode === "si" ? "Mua sỉ" : "Mua lẻ"); render(); return true;
  }
  const modeHtml = () => `<div class="mode" role="group" aria-label="Chế độ mua">
      <button data-mode="le" class="${S.mode === "le" ? "on" : ""}">🛍 Mua lẻ<small>Cho bản thân, gia đình</small></button>
      <button data-mode="si" class="${S.mode === "si" ? "on" : ""}">📦 Mua sỉ<small>Chi hội, Trung tâm, DN</small></button></div>`;
  const bindMode = (m) => $$("[data-mode]", m).forEach((b) => b.onclick = () => setMode(b.dataset.mode));

  /* ================= Trang chủ Tiện ích ================= */
  let dmFilter = "", query = "";
  const norm = (x) => String(x).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  const cardHtml = (p) => `<article class="pcard" data-sp="${p.id}">
      <a class="pic" href="#/sp/${p.id}" tabindex="-1"><span aria-hidden="true">${p.ic}</span>${S.mode === "le" && !p.tamNgung ? `<span class="off">-${Math.round(C.uuDaiHoiVien * 100)}%</span>` : ""}</a>
      <div class="body"><h3><a href="#/sp/${p.id}">${esc(p.ten)}</a></h3><div class="by">Sản phẩm của doanh nghiệp hội viên · ${esc(p.ncc)}</div>${priceHtml(p)}</div>
      <div class="acts">${p.tamNgung ? `<button class="btn sm gray" disabled>Tạm ngừng bán</button>` : `<button class="btn sm" data-add="${p.id}">Thêm vào giỏ</button>`}</div>
    </article>`;
  function viewHome() {
    const q = norm(query.trim());
    const list = C.sanPham.filter((p) => (!dmFilter || p.dm === dmFilter) && (!q || norm(p.ten + " " + p.ncc).includes(q)));
    const gt = S.gt && member(S.gt);
    const m = shell("cho", `
      <div class="search"><span aria-hidden="true">🔍</span><input id="q" type="search" placeholder="Tìm sản phẩm, nhà cung cấp…" value="${esc(query)}" aria-label="Tìm sản phẩm"></div>
      ${me() ? "" : `<a class="hero" href="#/hoi-vien"><div><b>Hội viên VACHE?</b><span>Đăng nhập bằng mã hội viên để nhận giá ưu đãi và tích điểm trừ hội phí.</span></div><span class="go">Đăng nhập →</span></a>`}
      ${gt ? `<div class="notice i">🤝 <div>Mua qua giới thiệu của <b>${esc(gt.ten)}</b> (${esc(gt.id)})</div></div>` : ""}
      ${modeHtml()}
      <div class="cats" role="tablist" aria-label="Danh mục"><button class="chip ${dmFilter ? "" : "on"}" data-dm="">Tất cả</button>${C.danhMuc.map((d) => `<button class="chip ${dmFilter === d.id ? "on" : ""}" data-dm="${d.id}">${d.ic} ${esc(d.ten)}</button>`).join("")}</div>
      <div class="sec-h"><h2>${dmFilter ? esc(C.danhMuc.find((d) => d.id === dmFilter).ten) : "Tất cả sản phẩm"}</h2><span>${list.length} sản phẩm</span></div>
      <div id="plist" class="pgrid">${list.map(cardHtml).join("") || `<p class="lead">Không tìm thấy sản phẩm phù hợp.</p>`}</div>`);
    bindMode(m);
    $$("[data-dm]", m).forEach((b) => b.onclick = () => { dmFilter = b.dataset.dm; render(); });
    $$("[data-add]", m).forEach((b) => b.onclick = () => addToCart(b.dataset.add));
    const qi = $("#q", m); let qt;
    qi.oninput = () => { clearTimeout(qt); qt = setTimeout(() => { query = qi.value; render(); const n = $("#q"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  }

  /* ================= Chi tiết sản phẩm ================= */
  function viewProduct(id) {
    const p = sp(id); if (!p) { location.hash = "#/cho"; return; }
    const dm = C.danhMuc.find((d) => d.id === p.dm);
    const m = shell("cho", `<nav class="crumb"><a href="#/cho">Tiện ích</a> › <a href="#/cho" id="crumbDm">${esc(dm.ten)}</a></nav>
      <div class="pd"><div class="pic-lg" aria-hidden="true">${p.ic}</div><div>
      <h1>${esc(p.ten)}</h1>
      <div class="by">Sản phẩm của doanh nghiệp hội viên · <b>${esc(p.ncc)}</b></div>
      <div class="pd-price">${priceHtml(p)}</div>
      ${active(me()) || S.mode === "si" ? "" : `<p class="hint"><a href="#/hoi-vien">Đăng nhập hội viên</a> để mua với giá hội viên.</p>`}
      <p>${esc(p.moTa)}</p></div></div>
      <div class="hoso" id="hoso"><b>📄 Hồ sơ pháp lý</b>${esc(p.hoSo.loai)}: ${esc(p.hoSo.so)}${p.hoSo.ghiChu ? `<br>⚠️ ${esc(p.hoSo.ghiChu)}` : ""}<br><small>Dữ liệu mẫu. Bản chính thức hiển thị bản chụp giấy tờ đã được kiểm tra.</small></div>
      <h2>Bảng giá sỉ theo số lượng</h2>
      <p class="lead" style="margin:0">Dành cho Chi hội, Trung tâm CSSK, doanh nghiệp hội viên.</p>
      <table class="tiers"><thead><tr><th>Số lượng</th><th>Giá mỗi ${esc(p.dv)}</th></tr></thead><tbody>
        <tr><td>Mua lẻ (hội viên)</td><td>${vnd(giaHoiVien(p))}</td></tr>
        ${C.bacGiaSi.map((b) => `<tr><td>Từ ${b.tu} ${esc(p.dv)}</td><td><b>${vnd(r1000(p.gia * (1 - b.giam)))}</b></td></tr>`).join("")}</tbody></table>
      ${modeHtml()}
      ${p.tamNgung ? `<div class="notice r">⛔ <div>Sản phẩm <b>tạm ngừng bán</b> vì hồ sơ pháp lý chưa đủ.</div></div>` : `
      <div class="buybar"><div class="stepper"><button id="dec" aria-label="Bớt">−</button><input id="sl" inputmode="numeric" value="${minSl()}" aria-label="Số lượng"><button id="inc" aria-label="Thêm">+</button></div>
      <button class="btn" id="add">Thêm vào giỏ</button></div>`}`);
    bindMode(m);
    $("#crumbDm", m).onclick = () => { dmFilter = p.dm; };
    if (p.tamNgung) return;
    const inp = $("#sl", m), get = () => Math.max(minSl(), parseInt(inp.value, 10) || minSl());
    $("#dec", m).onclick = () => inp.value = Math.max(minSl(), get() - 1);
    $("#inc", m).onclick = () => inp.value = get() + 1;
    $("#add", m).onclick = () => addToCart(p.id, get());
  }

  /* ================= Giỏ hàng ================= */
  function cartLines(buyer) {
    return S.cart.map((c) => { const p = sp(c.id); return { p, sl: c.sl, gia: giaDong(p, c.sl, S.mode, buyer) }; });
  }
  function viewCart() {
    const u = me(), lines = cartLines(u);
    const tong = lines.reduce((s, l) => s + (l.gia || 0) * l.sl, 0), ny = lines.reduce((s, l) => s + l.p.gia * l.sl, 0);
    const gt = S.gt && member(S.gt);
    const m = shell("gio", `<h1>🛒 Giỏ hàng</h1>
      ${modeHtml()}
      ${S.mode === "si" ? `<div class="notice i">📦 <div>Mua sỉ: tối thiểu <b>${C.bacGiaSi[0].tu}</b> mỗi sản phẩm. Giá giảm theo bậc số lượng, có hóa đơn VAT, giao tập trung.</div></div>
        <label class="f" for="dvm">Mua cho đơn vị</label><select class="inp" id="dvm">${C.loaiDonViMua.map((x) => `<option ${S.donViMua === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>` : ""}
      ${lines.length ? lines.map((l) => `<div class="cline" data-line="${l.p.id}"><div class="top"><span style="font-size:1.6em">${l.p.ic}</span><b>${esc(l.p.ten)}</b><button class="btn gray sm" data-del="${l.p.id}" aria-label="Bỏ khỏi giỏ">✕ Bỏ</button></div>
          <div class="bot"><div class="stepper"><button data-dec="${l.p.id}" aria-label="Bớt">−</button><input value="${l.sl}" data-sl="${l.p.id}" inputmode="numeric" aria-label="Số lượng"><button data-inc="${l.p.id}" aria-label="Thêm">+</button></div>
          <div style="text-align:right"><div class="lead" style="margin:0;font-size:.85em">${vnd(l.gia)} / ${esc(l.p.dv)}</div><b class="line-total">${vnd(l.gia * l.sl)}</b></div></div></div>`).join("")
        : `<div class="card" style="text-align:center"><p>Giỏ hàng đang trống.</p><a class="btn" href="#/cho">Xem tiện ích</a></div>`}
      ${lines.length ? `
      <h2>Mã giới thiệu</h2>
      ${gt ? `<div class="notice i" id="gtOk">🤝 <div>Người giới thiệu: <b>${esc(gt.ten)}</b> (mã ${esc(gt.id)}). <button class="btn gray sm" id="gtClear">Bỏ mã</button></div></div>`
        : `<p class="lead" style="margin:0 0 6px">Nếu có hội viên giới thiệu, nhập <b>mã hội viên</b> của người đó (ví dụ HV0004).</p>
        <div class="row" style="flex-wrap:nowrap"><input class="inp" id="gt" placeholder="Mã hội viên người giới thiệu" autocapitalize="characters"><button class="btn gray" id="gtApply">Áp dụng</button></div>`}
      <div class="sum" style="margin-top:16px" id="sum">
        <div class="r"><span>Theo giá niêm yết</span><span>${vnd(ny)}</span></div>
        ${ny - tong > 0 ? `<div class="r save"><span>${S.mode === "si" ? "Giảm giá sỉ" : "Ưu đãi hội viên"}</span><span>−${vnd(ny - tong)}</span></div>` : ""}
        <div class="r big"><span>Cần thanh toán</span><span id="total">${vnd(tong)}</span></div>
        ${active(u) ? `<div class="r"><span>Điểm thưởng nhận được</span><span>+${Math.floor(tong / C.diem.moiDong)} điểm</span></div>` : `<div class="lead" style="margin:6px 0 0;font-size:.85em"><a href="#/hoi-vien">Đăng nhập hội viên</a> để được giá ưu đãi và tích điểm trừ hội phí.</div>`}
      </div>
      <a class="btn block" href="#/thanh-toan" style="margin-top:14px" id="toPay">Đặt hàng →</a>` : ""}`);
    bindMode(m);
    const dvm = $("#dvm", m); if (dvm) dvm.onchange = () => { S.donViMua = dvm.value; save(); };
    const setSl = (id, v) => { const c = S.cart.find((x) => x.id === id); c.sl = Math.max(minSl(), v || minSl()); save(); render(); };
    $$("[data-dec]", m).forEach((b) => b.onclick = () => setSl(b.dataset.dec, S.cart.find((x) => x.id === b.dataset.dec).sl - 1));
    $$("[data-inc]", m).forEach((b) => b.onclick = () => setSl(b.dataset.inc, S.cart.find((x) => x.id === b.dataset.inc).sl + 1));
    $$("[data-sl]", m).forEach((i) => i.onchange = () => setSl(i.dataset.sl, parseInt(i.value, 10)));
    $$("[data-del]", m).forEach((b) => b.onclick = async () => {
      const p = sp(b.dataset.del); if (!(await confirmBox(`Bỏ “${p.ten}” khỏi giỏ hàng?`, "Bỏ khỏi giỏ"))) return;
      S.cart = S.cart.filter((x) => x.id !== p.id); save(); log("Bỏ khỏi giỏ", p.ten); render();
    });
    const ap = $("#gtApply", m); if (ap) ap.onclick = () => applyGt($("#gt", m).value);
    const cl = $("#gtClear", m); if (cl) cl.onclick = () => { S.gt = ""; save(); log("Bỏ mã giới thiệu"); render(); };
  }
  function applyGt(code) {
    const g = member(code);
    if (!g) return toast("Không tìm thấy mã hội viên này. Xin kiểm tra lại."), false;
    if (!active(g)) return toast("Hội viên này chưa ở trạng thái hoạt động."), false;
    if (S.session && g.id === S.session) return toast("Không dùng mã của chính mình làm mã giới thiệu."), false;
    S.gt = g.id; save(); log("Áp dụng mã giới thiệu", g.id); toast("Đã áp dụng mã giới thiệu của " + g.ten + "."); render(); return true;
  }

  /* ================= Thanh toán (mô phỏng) ================= */
  let payMethod = "vietqr";
  function fakeQR(seed) {
    let h = 2166136261; for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    const N = 25, cells = [];
    const finder = (x, y) => [[0, 0], [N - 7, 0], [0, N - 7]].some(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
    const fOn = (x, y) => { const u = x >= N - 7 ? x - (N - 7) : x, v = y >= N - 7 ? y - (N - 7) : y; return u === 0 || u === 6 || v === 0 || v === 6 || (u >= 2 && u <= 4 && v >= 2 && v <= 4); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let on; if (finder(x, y)) on = fOn(x, y); else { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; on = (h >>> 0) % 2 === 0; }
      if (on) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
    }
    return `<svg viewBox="-1 -1 ${N + 2} ${N + 2}" role="img" aria-label="Mã QR minh họa, không dùng để chuyển tiền"><rect x="-1" y="-1" width="${N + 2}" height="${N + 2}" fill="#fff"/><g fill="#0f172a">${cells.join("")}</g></svg>`;
  }
  function viewPay() {
    const u = me(), lines = cartLines(u);
    if (!lines.length) { location.hash = "#/gio"; return; }
    if (S.mode === "si" && !canSi(u)) { S.mode = "le"; save(); }
    const tong = lines.reduce((s, l) => s + l.gia * l.sl, 0);
    const m = shell("gio", `<p><a href="#/gio">← Quay lại giỏ hàng</a></p><h1>Thanh toán</h1>
      <div class="notice y">ℹ️ <div><b>Chỉ minh họa.</b> Không có tiền thật được chuyển. Bản chính thức chỉ nhận chuyển khoản vào tài khoản đứng tên <b>công ty vận hành sàn</b>, hoặc trả tiền khi nhận hàng.</div></div>
      <div class="sum"><div class="r"><span>${lines.length} sản phẩm · ${S.mode === "si" ? "Mua sỉ" + (S.donViMua ? " cho " + esc(S.donViMua) : "") : "Mua lẻ"}</span></div><div class="r big"><span>Cần thanh toán</span><span>${vnd(tong)}</span></div></div>
      <label class="f" for="ten">Người nhận</label><input class="inp" id="ten" value="${esc(u ? u.ten : "")}" autocomplete="name">
      <label class="f" for="sdt">Số điện thoại</label><input class="inp" id="sdt" value="${esc(u ? u.sdt : "")}" inputmode="tel" autocomplete="tel">
      <label class="f" for="dc">Địa chỉ nhận hàng</label><input class="inp" id="dc" placeholder="Số nhà, đường, phường/xã, tỉnh/thành" autocomplete="street-address">
      <h2>Cách thanh toán</h2>
      <div class="pay" role="radiogroup">
        <label class="${payMethod === "vietqr" ? "on" : ""}"><input type="radio" name="pm" value="vietqr" ${payMethod === "vietqr" ? "checked" : ""}><span><b>Chuyển khoản bằng mã VietQR</b><br><small>Mở ứng dụng ngân hàng, quét mã</small></span></label>
        <label class="${payMethod === "cod" ? "on" : ""}"><input type="radio" name="pm" value="cod" ${payMethod === "cod" ? "checked" : ""}><span><b>Trả tiền khi nhận hàng (COD)</b><br><small>Kiểm tra hàng rồi mới trả tiền</small></span></label>
      </div>
      ${payMethod === "vietqr" ? `<div class="qr" id="qr">${fakeQR(JSON.stringify(S.cart) + tong)}<div class="wm">MÃ MINH HỌA — KHÔNG CHUYỂN TIỀN</div><div>Người nhận: ${esc(C.donViVanHanh)}<br>Số tiền: <b>${vnd(tong)}</b></div></div>` : ""}
      <div class="notice r">🛡 <div>Cảnh giác lừa đảo: Trang Tiện ích <b>không bao giờ</b> yêu cầu chuyển tiền vào tài khoản cá nhân hay gọi điện đòi mã OTP.</div></div>
      <button class="btn block green" id="confirm">✔ Xác nhận đặt hàng</button>`);
    $$("[name=pm]", m).forEach((r) => r.onchange = () => { payMethod = r.value; render(); });
    $("#confirm", m).onclick = async () => {
      if (!$("#ten", m).value.trim() || !$("#sdt", m).value.trim()) { toast("Xin nhập tên và số điện thoại người nhận."); return; }
      if (!(await confirmBox(`Đặt đơn hàng ${vnd(tong)} (${payMethod === "cod" ? "trả khi nhận hàng" : "chuyển khoản VietQR"})?`, "Đặt hàng"))) return;
      const o = makeOrder({ buyerId: S.session, cart: S.cart, mode: S.mode, gt: S.gt, tt: payMethod, donViMua: S.mode === "si" ? S.donViMua || C.loaiDonViMua[0] : "" });
      S.cart = []; save(); log("Đặt hàng", `${o.id} · ${vnd(o.tong)} · ${o.mode === "si" ? "sỉ" : "lẻ"}${o.gt ? " · giới thiệu " + o.gt : ""}`);
      location.hash = "#/xong/" + o.id;
    };
  }
  function viewDone(id) {
    const o = S.orders.find((x) => x.id === id); if (!o) { location.hash = "#/cho"; return; }
    shell("gio", `<div class="card" style="text-align:center"><div style="font-size:3em">✅</div><h1>Đặt hàng thành công</h1>
      <p>Mã đơn: <span class="code" id="orderId">${esc(o.id)}</span></p><p class="big-num">${vnd(o.tong)}</p>
      <p>${o.tt === "cod" ? "Xin chuẩn bị tiền khi nhận hàng." : "Đơn sẽ được xác nhận khi công ty vận hành nhận được tiền (mô phỏng)."}</p>
      ${o.diem ? `<div class="notice i" id="earned">⭐ <div>Được cộng <b>${o.diem} điểm</b> — dùng để trừ vào hội phí.</div></div>` : ""}
      <div class="row" style="justify-content:center"><a class="btn" href="#/cho">Tiếp tục mua</a>${o.hv ? `<a class="btn gray" href="#/hoi-vien">Xem điểm của tôi</a>` : ""}</div></div>`);
  }

  /* ================= Hội viên: đăng nhập, điểm, hội phí, mã giới thiệu ================= */
  function viewMember() {
    const u = me();
    if (!u) {
      const samples = members().filter((x) => x.trangThai === "hoat-dong").slice(0, 7);
      const m = shell("hoi-vien", `<h1>👤 Đăng nhập hội viên</h1>
        <p class="lead">Nhập <b>mã hội viên</b> (in trên thẻ hội viên) để được giá hội viên và tích điểm.</p>
        <label class="f" for="ma">Mã hội viên</label><input class="inp" id="ma" placeholder="Ví dụ: HV0004" autocapitalize="characters" autocomplete="username">
        <button class="btn block" id="login" style="margin-top:12px">Đăng nhập</button>
        <div class="notice y" style="margin-top:16px">ℹ️ <div><b>Bản trình diễn.</b> Bản chính thức xác nhận bằng mã OTP gửi qua Zalo/SMS tới số điện thoại của hội viên. Đăng nhập là <b>miễn phí</b>, không có phí gia nhập hay ký quỹ.</div></div>
        <h2>Mã mẫu để thử</h2><div class="grid" style="gap:8px">${samples.map((x) => `<button class="acc" data-ma="${x.id}"><div class="avatar">${esc(x.id.slice(-2))}</div><div><b>${esc(x.id)} · ${esc(x.ten)}</b><span>${esc(donViName(x.donVi))}${canSi(x) ? " · được mua sỉ" : ""}</span></div></button>`).join("")}</div>`);
      const go = (code) => {
        const x = member(code);
        if (!x) return toast("Không tìm thấy mã hội viên này.");
        if (!active(x)) return toast("Hồ sơ hội viên này đang chờ duyệt, chưa dùng giá hội viên được.");
        S.session = x.id; if (S.gt === x.id) S.gt = ""; if (S.mode === "si" && !canSi(x)) S.mode = "le";
        save(); log("Hội viên đăng nhập", x.id); toast("Xin chào " + x.ten + "! Đã áp dụng giá hội viên."); render();
      };
      $("#login", m).onclick = () => go($("#ma", m).value);
      $("#ma", m).onkeydown = (e) => { if (e.key === "Enter") go(e.target.value); };
      $$("[data-ma]", m).forEach((b) => b.onclick = () => go(b.dataset.ma));
      return;
    }
    const diem = diemCua(u.id), daTru = hoiPhiTruBangDiem(u.id), hp = hoiPhiStatus(u);
    const conLai = Math.max(0, C.hoiPhiNam - daTru), canDung = Math.min(diem, Math.ceil(conLai / C.diem.giaTriMotDiem));
    const myOrders = S.orders.filter((o) => o.hv === u.id).slice().reverse();
    const refOrders = S.orders.filter((o) => o.gt === u.id);
    const hh = rates() ? refOrders.reduce((s, o) => s + tachOf(o).gioiThieu, 0) : null;
    const link = location.href.split("#")[0].split("?")[0] + "?gt=" + u.id;
    const m = shell("hoi-vien", `<h1>Xin chào, ${esc(u.ten)}</h1>
      <p class="lead">Mã hội viên <b>${esc(u.id)}</b> · ${esc(donViName(u.donVi))} · ${esc(SEED.loaiHoiVien[u.loai] || "")}</p>
      <div class="notice i">✔ <div>Đang áp dụng <b>giá hội viên</b>${canSi(u) ? " · được <b>mua sỉ</b> cho đơn vị" : ""}.</div></div>

      <div class="card"><h2 style="margin-top:0">⭐ Điểm thưởng</h2>
        <div class="big-num" id="diem">${diem} điểm</div><p class="lead" style="margin:4px 0 0">= ${vnd(diem * C.diem.giaTriMotDiem)} hội phí. Cứ ${vnd(C.diem.moiDong)} mua hàng được 1 điểm.</p>
        <h3>Hội phí năm ${year()}: ${vnd(C.hoiPhiNam)}</h3>
        ${hp === "da-dong" || hp === "mien" ? `<p id="hpStatus">✅ Hội phí năm nay đã ${hp === "mien" ? "được miễn" : "đóng đủ"}. Điểm được giữ lại cho năm sau.</p>`
          : `<p id="hpStatus">Đã trừ bằng điểm: <b>${vnd(daTru)}</b> · Còn phải đóng: <b id="conLai">${vnd(conLai)}</b></p>
            <button class="btn yellow block" id="useDiem" ${canDung ? "" : "disabled"}>Dùng ${canDung} điểm trừ ${vnd(Math.min(conLai, canDung * C.diem.giaTriMotDiem))} hội phí</button>`}
        <p class="lead" style="font-size:.82em;margin:8px 0 0">Điểm do công ty vận hành nền tảng tài trợ; phần trừ hội phí được công ty chuyển vào Quỹ Hội.</p></div>

      <div class="card" style="margin-top:14px"><h2 style="margin-top:0">🤝 Mã giới thiệu của tôi</h2>
        <p>Mã giới thiệu chính là mã hội viên: <span class="code" id="myCode">${esc(u.id)}</span></p>
        <p class="lead" style="margin:0 0 8px">Gửi đường dẫn cho người thân, bạn bè:</p>
        <div class="row" style="flex-wrap:nowrap"><input class="inp" id="refLink" value="${esc(link)}" readonly><button class="btn gray" id="copy">Sao chép</button></div>
        <p>Đơn hàng qua lời giới thiệu của tôi: <b>${refOrders.length}</b> · Hoa hồng: <b id="hh">${hh === null ? "đang chờ đối soát" : vnd(hh)}</b></p>
        <div class="notice y" style="margin:0">⚖️ <div>Hoa hồng <b>chỉ 1 tầng</b>: chỉ tính trên đơn của người mua trực tiếp dùng mã của mình. <b>Không</b> có thưởng khi rủ người khác vào Hội hay vào Chợ, <b>không</b> hưởng từ đơn của người mà họ giới thiệu tiếp.</div></div></div>

      <h2>🧾 Đơn hàng của tôi (${myOrders.length})</h2>
      ${myOrders.length ? myOrders.map((o) => `<div class="cline"><div class="top"><b>${esc(o.id)} · ${fmtDate(o.t)}</b><span class="tag ${o.mode === "si" ? "t-yellow" : "t-info"}">${o.mode === "si" ? "Sỉ" : "Lẻ"}</span></div><div class="bot"><span>${o.lines.map((l) => esc(l.ten) + " × " + l.sl).join("; ")}</span><b>${vnd(o.tong)}</b></div></div>`).join("") : `<p class="lead">Chưa có đơn nào.</p>`}
      <button class="btn gray block" id="logout" style="margin-top:16px">Thoát tài khoản hội viên</button>`);
    $("#copy", m).onclick = () => { const i = $("#refLink", m); i.select(); try { navigator.clipboard.writeText(i.value); } catch (e) { document.execCommand("copy"); } toast("Đã sao chép đường dẫn giới thiệu."); };
    const ud = $("#useDiem", m); if (ud) ud.onclick = async () => {
      const tien = Math.min(conLai, canDung * C.diem.giaTriMotDiem);
      if (!(await confirmBox(`Dùng ${canDung} điểm để trừ ${vnd(tien)} vào hội phí năm ${year()}?`, "Trừ hội phí"))) return;
      S.diemDung.push({ t: Date.now(), hv: u.id, diem: canDung, tien, nam: year() });
      if (hoiPhiTruBangDiem(u.id) >= C.hoiPhiNam) {
        S.hoiPhiDaDong[u.id] = year();
        const A = readAdmin(), x = A && A.members && A.members.find((y) => y.id === u.id); if (x) { x.hoiPhi = "da-dong"; writeAdmin(A); }
      }
      save(); log("Trừ hội phí bằng điểm", `${u.id} · ${canDung} điểm = ${vnd(tien)}`); toast("Đã trừ " + vnd(tien) + " vào hội phí."); render();
    };
    $("#logout", m).onclick = () => { log("Hội viên thoát", u.id); S.session = null; S.mode = "le"; save(); render(); };
  }

  /* ================= Quy định ================= */
  function viewRules() {
    shell("quy-dinh", `<h1>⚖️ Quy định & minh bạch</h1>
      <div class="card"><ol style="padding-left:22px;margin:0">
        <li><b>Hội không kinh doanh.</b> Theo pháp luật Việt Nam, Hội là tổ chức xã hội – nghề nghiệp phi lợi nhuận, không trực tiếp kinh doanh. Sàn do <b>${esc(C.donViVanHanh)}</b> vận hành, đăng ký với Bộ Công Thương theo quy định thương mại điện tử.</li>
        <li><b>Quỹ Hội</b> nhận phí hợp tác theo tỷ lệ doanh thu (phần Trung ương và phần chi hội của người mua), công khai hằng tháng trên trang quản trị và báo cáo tài chính.</li>
        <li><b>Hoa hồng chỉ 1 tầng</b>: chỉ người giới thiệu trực tiếp được hưởng, tính trên đơn mua thật.</li>
        <li><b>Không phí gia nhập, không ký quỹ, không thưởng tuyển người</b>, không bắt mua hàng để giữ quyền lợi.</li>
        <li>Sản phẩm trên Trang Tiện ích là <b>sản phẩm của doanh nghiệp hội viên</b>. Hội không bảo chứng, không gắn nhãn chứng nhận lên sản phẩm.</li>
        <li>Mỗi sản phẩm phải có <b>hồ sơ pháp lý</b> (công bố sản phẩm, số lưu hành, nội dung quảng cáo đã được xác nhận). Thiếu hồ sơ → tạm ngừng bán.</li>
        <li>Không quảng cáo “chữa khỏi”, “thay thế thuốc”. Thực phẩm bảo vệ sức khỏe không phải là thuốc.</li>
        <li>Thanh toán chỉ qua tài khoản đứng tên công ty vận hành hoặc trả khi nhận hàng. Đổi trả trong 7 ngày (bản mẫu).</li>
      </ol></div>
      <p class="lead" style="margin-top:14px">Bản trình diễn. Điều khoản chính thức cần luật sư thẩm định trước khi ký thỏa thuận hợp tác.</p>
      <p><a href="#/doi-soat">📊 Đối soát Tiện ích (dành cho Văn phòng Hội)</a></p>`);
  }

  /* ================= Đối soát Tiện ích (dành cho Hội) ================= */
  let dsKy = "thang";
  function viewRecon() {
    if (!canAdmin("tienich.doisoat")) {
      shell("quy-dinh", `<h1>📊 Đối soát Tiện ích</h1><div class="notice r" id="denied">🔒 <div>Mục này dành cho tài khoản quản trị được cấp quyền <b>“Xem đối soát Chợ”</b> (Văn phòng TW Hội, Ban Kiểm tra). Xin đăng nhập trang quản trị trước.</div></div>
        <a class="btn block" href="../quan-tri/">Đăng nhập trang quản trị</a>`);
      return;
    }
    const now = new Date(), y = now.getFullYear(), mo = now.getMonth();
    const inKy = (t) => { const d = new Date(t); if (dsKy === "tat-ca") return true; if (dsKy === "thang") return d.getFullYear() === y && d.getMonth() === mo; const p = new Date(y, mo - 1, 1); return d.getFullYear() === p.getFullYear() && d.getMonth() === p.getMonth(); };
    const R0 = rates(), os = S.orders.filter((o) => inKy(o.t)).map((o) => ({ ...o, tach: tachOf(o) }));
    const sum = (f) => os.reduce((s, o) => s + f(o), 0);
    const T = { dt: sum((o) => o.tong), uuDai: sum((o) => o.tach.uuDai), gt: sum((o) => o.tach.gioiThieu), tw: sum((o) => o.tach.quyTW), ch: sum((o) => o.tach.quyChiHoi), nt: sum((o) => o.tach.nenTang) };
    const hpDiem = S.diemDung.filter((x) => inKy(x.t)).reduce((s, x) => s + x.tien, 0);
    const byDv = {}; os.forEach((o) => { const k = o.donVi || "tw"; byDv[k] = byDv[k] || { n: 0, dt: 0, ch: 0 }; byDv[k].n++; byDv[k].dt += o.tong; byDv[k].ch += o.tach.quyChiHoi; });
    const byRef = {}; os.filter((o) => o.gt).forEach((o) => { byRef[o.gt] = byRef[o.gt] || { n: 0, dt: 0, hh: 0 }; byRef[o.gt].n++; byRef[o.gt].dt += o.tong; byRef[o.gt].hh += o.tach.gioiThieu; });
    const L = (R0 || zeroRates()).le, Si = (R0 || zeroRates()).si;
    const m = shell("quy-dinh", `<p><a href="../quan-tri/">← Về trang quản trị</a></p>
      <h1>📊 Đối soát Tiện ích Hội viên</h1>
      <p class="lead">Số liệu để Hội tự kiểm tra phần trích về Quỹ VACHE. Người xem: <b>${esc(adminUser().ten)}</b>.</p>
      <div class="notice y">ℹ️ <div><b>Bản trình diễn:</b> đơn hàng là dữ liệu mẫu trong trình duyệt; tỷ lệ phân chia nhập ở mục <b>Tỷ lệ phân chia</b> bên dưới, chỉ lưu trên máy này. Hội nhận phần trích dưới dạng <b>phí hợp tác vào Quỹ Hội</b>, không trực tiếp kinh doanh.</div></div>
      <div class="filters">${[["thang", "Tháng này"], ["thang-truoc", "Tháng trước"], ["tat-ca", "Tất cả"]].map(([k, l]) => `<button class="chip ${dsKy === k ? "on" : ""}" data-ky="${k}">${l}</button>`).join("")}
        <span class="sp"></span><button class="btn gray sm" id="csv">⬇ Tải bảng đối soát (CSV)</button></div>
      <div class="kpi" id="kpi">
        <div class="card"><div class="lb">Số đơn</div><div class="v" id="kN">${os.length}</div></div>
        <div class="card"><div class="lb">Doanh thu (thực thu)</div><div class="v" id="kDT">${vnd(T.dt)}</div></div>
        <div class="card"><div class="lb">Quỹ VACHE (TW + chi hội)</div><div class="v" id="kQuy" style="color:var(--brand)">${vnd(T.tw + T.ch)}</div></div>
        <div class="card"><div class="lb">Hoa hồng giới thiệu</div><div class="v" id="kHH">${vnd(T.gt)}</div></div>
        <div class="card"><div class="lb">Hội phí trả bằng điểm</div><div class="v" id="kHP">${vnd(hpDiem)}</div></div>
      </div>

      <div class="sec-title"><h2>Quỹ VACHE theo đơn vị</h2></div>
      <div class="tbl-wrap"><table class="tbl" id="tblQuy"><thead><tr><th>Đơn vị</th><th class="num">Số đơn</th><th class="num">Doanh thu</th><th class="num">Phần trích</th></tr></thead><tbody>
        <tr><td><b>Quỹ Trung ương Hội</b><div class="lead" style="margin:0;font-size:.8em">${pct(L.quyTW)} bán lẻ · ${pct(Si.quyTW)} bán sỉ, trên mọi đơn</div></td><td class="num">${os.length}</td><td class="num">${vnd(T.dt)}</td><td class="num"><b>${vnd(T.tw)}</b></td></tr>
        ${Object.entries(byDv).sort((a, b) => b[1].ch - a[1].ch).map(([k, v]) => `<tr data-dv="${esc(k)}"><td>${esc(donViName(k))}<div class="lead" style="margin:0;font-size:.8em">Phần chi hội/đơn vị của người mua</div></td><td class="num">${v.n}</td><td class="num">${vnd(v.dt)}</td><td class="num"><b>${vnd(v.ch)}</b></td></tr>`).join("")}
        <tr><td><b>Tổng Quỹ VACHE</b></td><td></td><td></td><td class="num"><b id="tongQuy">${vnd(T.tw + T.ch)}</b></td></tr></tbody></table></div>

      <div class="sec-title"><h2>Hoa hồng người giới thiệu (1 tầng)</h2></div>
      <div class="tbl-wrap"><table class="tbl" id="tblHH"><thead><tr><th>Người giới thiệu</th><th class="num">Số đơn</th><th class="num">Giá trị đơn</th><th class="num">Hoa hồng</th></tr></thead><tbody>
        ${Object.entries(byRef).sort((a, b) => b[1].hh - a[1].hh).map(([k, v]) => `<tr data-ref="${esc(k)}"><td>${esc(k)} · ${esc(member(k)?.ten || "")}</td><td class="num">${v.n}</td><td class="num">${vnd(v.dt)}</td><td class="num"><b>${vnd(v.hh)}</b></td></tr>`).join("") || `<tr><td colspan="4">Không có đơn qua giới thiệu.</td></tr>`}
      </tbody></table></div>

      <div class="sec-title"><h2>Tỷ lệ phân chia (nội bộ)</h2></div>
      <div class="card" id="rateBox"><p style="margin-top:0">${R0 ? "✅ Đang dùng tỷ lệ đã nhập trên máy này." : "⚠️ <b>Chưa nhập tỷ lệ</b> — các phần trích đang tính bằng 0."} Tỷ lệ <b>không lưu trên mạng</b>, chỉ lưu trong trình duyệt này (bản chính thức đọc từ máy chủ). Nhập theo % đã thỏa thuận trong hợp đồng.</p>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Phần</th><th class="num">Bán lẻ (% giá niêm yết)</th><th class="num">Bán sỉ (% giá sỉ)</th></tr></thead><tbody>
          ${RATE_FIELDS.map(([k, l]) => `<tr><td>${l}</td><td class="num"><input class="inp" style="max-width:110px;text-align:right" inputmode="decimal" id="r-le-${k}" value="${R0 ? +(R0.le[k] * 100).toFixed(2) : ""}" aria-label="${l} — bán lẻ"></td><td class="num"><input class="inp" style="max-width:110px;text-align:right" inputmode="decimal" id="r-si-${k}" value="${R0 ? +(R0.si[k] * 100).toFixed(2) : ""}" aria-label="${l} — bán sỉ"></td></tr>`).join("")}
        </tbody></table></div>
        <div class="row" style="margin-top:10px"><button class="btn" id="saveRates">Lưu tỷ lệ trên máy này</button>${R0 ? `<button class="btn gray" id="clearRates">Xóa tỷ lệ</button>` : ""}</div></div>
      <div class="sec-title"><h2>Phân chia tổng (nội bộ)</h2></div>
      <div class="internal" id="internal"><p style="margin-top:0">🔒 <b>Nội bộ — chỉ hiện trong màn Đối soát.</b> Tỷ lệ của công ty vận hành không hiển thị trên giao diện công khai của Chợ.</p>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Phần</th><th class="num">Bán lẻ (trên giá niêm yết)</th><th class="num">Bán sỉ (trên giá sỉ)</th><th class="num">Số tiền kỳ này</th></tr></thead><tbody>
          <tr><td>Ưu đãi giá cho hội viên</td><td class="num">${pct(C.uuDaiHoiVien)}</td><td class="num">— (trong giá sỉ)</td><td class="num">${vnd(T.uuDai)}</td></tr>
          <tr><td>Hoa hồng người giới thiệu (1 tầng)</td><td class="num">${pct(L.gioiThieu)}</td><td class="num">${pct(Si.gioiThieu)}</td><td class="num">${vnd(T.gt)}</td></tr>
          <tr><td>Quỹ VACHE — Trung ương</td><td class="num">${pct(L.quyTW)}</td><td class="num">${pct(Si.quyTW)}</td><td class="num">${vnd(T.tw)}</td></tr>
          <tr><td>Quỹ VACHE — chi hội của người mua</td><td class="num">${pct(L.quyChiHoi)}</td><td class="num">${pct(Si.quyChiHoi)}</td><td class="num">${vnd(T.ch)}</td></tr>
          <tr><td>Công ty vận hành nền tảng</td><td class="num">${pct(L.nenTang)}</td><td class="num">${pct(Si.nenTang)}</td><td class="num" id="ntAmt">${vnd(T.nt)}</td></tr>
        </tbody></table></div>
        <p style="margin-bottom:0;font-size:.85em">Hoa hồng giới thiệu chỉ phát sinh khi đơn có mã giới thiệu. Điểm thưởng trừ hội phí do công ty vận hành chi từ phần nền tảng.</p></div>

      <div class="sec-title"><h2>Danh sách đơn (${os.length})</h2></div>
      <div class="tbl-wrap"><table class="tbl" id="tblDon"><thead><tr><th>Mã đơn</th><th>Ngày</th><th>Người mua</th><th>Loại</th><th>Giới thiệu</th><th class="num">Thực thu</th><th class="num">Quỹ VACHE</th></tr></thead><tbody>
        ${os.slice().reverse().map((o) => `<tr><td>${esc(o.id)}${o.demo ? ' <span class="tag t-draft">mẫu</span>' : ""}</td><td>${fmtDate(o.t)}</td><td>${esc(o.ten)}<div class="lead" style="margin:0;font-size:.8em">${esc(donViName(o.donVi))}</div></td><td>${o.mode === "si" ? "Sỉ" + (o.donViMua ? " · " + esc(o.donViMua) : "") : "Lẻ"}</td><td>${esc(o.gt || "—")}</td><td class="num">${vnd(o.tong)}</td><td class="num">${vnd(o.tach.quyTW + o.tach.quyChiHoi)}</td></tr>`).join("")}
      </tbody></table></div>`, true);
    $$("[data-ky]", m).forEach((b) => b.onclick = () => { dsKy = b.dataset.ky; render(); });
    $("#saveRates", m).onclick = async () => {
      const r = zeroRates(); let bad = false;
      ["le", "si"].forEach((md) => RATE_FIELDS.forEach(([k]) => { const v = parseFloat(($("#r-" + md + "-" + k, m).value || "0").replace(",", ".")); if (isNaN(v) || v < 0 || v > 100) bad = true; else r[md][k] = v / 100; }));
      if (bad) { toast("Tỷ lệ phải là số từ 0 đến 100."); return; }
      if (!(await confirmBox("Lưu tỷ lệ phân chia trên máy này? Số liệu đối soát sẽ tính lại theo tỷ lệ mới.", "Lưu tỷ lệ"))) return;
      try { localStorage.setItem(RATE_KEY, JSON.stringify(r)); } catch (e) { /* bỏ qua */ }
      log("Cập nhật tỷ lệ đối soát", "lưu trên máy này"); toast("Đã lưu tỷ lệ."); render();
    };
    const cr = $("#clearRates", m); if (cr) cr.onclick = async () => {
      if (!(await confirmBox("Xóa tỷ lệ phân chia đã lưu trên máy này?", "Xóa"))) return;
      try { localStorage.removeItem(RATE_KEY); } catch (e) { /* bỏ qua */ }
      log("Xóa tỷ lệ đối soát"); render();
    };
    $("#csv", m).onclick = () => {
      const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [["Mã đơn", "Ngày", "Mã hội viên", "Người mua", "Đơn vị", "Loại", "Mã giới thiệu", "Thực thu", "Ưu đãi", "Hoa hồng GT", "Quỹ TW", "Quỹ chi hội", "Nền tảng"]]
        .concat(os.map((o) => [o.id, new Date(o.t).toLocaleDateString("vi-VN"), o.hv, o.ten, donViName(o.donVi), o.mode === "si" ? "Sỉ" : "Lẻ", o.gt, o.tong, o.tach.uuDai, o.tach.gioiThieu, o.tach.quyTW, o.tach.quyChiHoi, o.tach.nenTang]));
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + rows.map((r) => r.map(q).join(",")).join("\n")], { type: "text/csv" }));
      a.download = "doi-soat-tienich-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click(); log("Tải bảng đối soát", dsKy);
    };
  }

  /* ================= Điều hướng ================= */
  const ROUTES = { cho: viewHome, sp: viewProduct, gio: viewCart, "thanh-toan": viewPay, xong: viewDone, "hoi-vien": viewMember, "quy-dinh": viewRules, "doi-soat": viewRecon };
  function render() {
    const [route, arg] = (location.hash.slice(2) || "cho").split("/");
    (ROUTES[route] || viewHome)(arg);
  }
  if (S.needSeed) { delete S.needSeed; seedOrders(); save(); }
  /* Đường dẫn giới thiệu: .../tien-ich/?gt=HV0004 */
  const gtParam = new URLSearchParams(location.search).get("gt");
  if (gtParam && gtParam.toUpperCase() !== S.gt) {
    const g = member(gtParam);
    if (active(g) && g.id !== S.session) { S.gt = g.id; save(); log("Mở Trang Tiện ích qua đường dẫn giới thiệu", g.id); }
  }
  window.addEventListener("hashchange", render);
  render();
})();
