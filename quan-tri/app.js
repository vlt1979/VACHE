/* VACHE — Trang quản trị (bản trình diễn chạy trên trình duyệt).
 * - Không cần cài đặt, chạy được trên GitHub Pages.
 * - Dữ liệu lưu trong trình duyệt (localStorage). Bản chính thức sẽ nối máy chủ (xem docs/).
 * - Trợ lý AI gọi qua máy chủ trung gian (api/worker.js) — khóa API không bao giờ nằm ở trình duyệt.
 */
(function () {
  "use strict";
  const SEED = window.VACHE_SEED;
  const KEY = "vache-admin-v1";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fmtDate = (t) => { const d = new Date(t); return isNaN(d) ? "" : d.toLocaleDateString("vi-VN") + " " + d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }); };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ================= Lưu trữ ================= */
  function freshState() {
    return {
      users: clone(SEED.users), matrix: clone(SEED.matrix), members: clone(SEED.members),
      businesses: clone(SEED.businesses), donVi: clone(SEED.donVi),
      posts: [
        { id: "p-demo1", title: "Chi hội Hà Nội tổ chức khám sức khỏe miễn phí cho người cao tuổi", cat: "Chi hội địa phương", sapo: "", html: "<p>sáng ngày 28/11, chi hội hà nội đã phối hợp với trạm y tế phường tổ chức khám sức khỏe miễn phí cho hơn 200 người cao tuổi .</p><p>Chương trình nhận được sự hưởng ứng nhiệt tình của bà con.</p>", cover: "", status: "pending", author: "u3", created: Date.now() - 864e5, updated: Date.now() - 36e5, note: "", history: [] },
        { id: "p-demo2", title: "Thông báo lịch họp Ban Thường vụ tháng 12", cat: "Thông báo", sapo: "", html: "<p>Văn phòng TW Hội trân trọng thông báo lịch họp Ban Thường vụ...</p>", cover: "", status: "draft", author: "u3", created: Date.now() - 2 * 864e5, updated: Date.now() - 2 * 864e5, note: "", history: [] }
      ],
      log: [], settings: { aiEndpoint: "", aiToken: "", size: "" }, session: null,
      feePolicy: clone(SEED.feePolicy), messages: [], v: 2
    };
  }
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || freshState(); } catch (e) { S = freshState(); }
  /* Nâng cấp dữ liệu đã lưu từ bản cũ: thêm chính sách hội phí, lịch sử tin, quyền mới. */
  if ((S.v || 1) < 2) {
    S.feePolicy = S.feePolicy || clone(SEED.feePolicy); S.messages = S.messages || [];
    Object.entries(SEED.matrix).forEach(([r, perms]) => { S.matrix[r] = S.matrix[r] || []; perms.forEach((p) => { if (!S.matrix[r].includes(p)) S.matrix[r].push(p); }); });
    S.v = 2;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast("Bộ nhớ trình duyệt đã đầy — hãy xóa bớt ảnh hoặc sao lưu dữ liệu ở mục Cài đặt."); }
  }
  function log(action, detail) {
    S.log.unshift({ t: Date.now(), user: me()?.ten || "—", action, detail: detail || "" });
    S.log = S.log.slice(0, 500); save();
  }
  const me = () => S.session && S.users.find((u) => u.id === S.session);
  const can = (p) => { const u = me(); return !!u && (S.matrix[u.role] || []).includes(p); };
  const roleName = (r) => SEED.roles[r]?.ten || r;
  const donViName = (id) => S.donVi.find((d) => d.id === id)?.ten || "—";
  const initials = (n) => n.split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase();

  /* ================= Thông báo nhỏ ================= */
  let toastT;
  function toast(msg) {
    let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.remove("hidden"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add("hidden"), 4200);
  }
  function modal(html, onMount) {
    const bg = document.createElement("div"); bg.className = "modal-bg";
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.addEventListener("click", (e) => { if (e.target === bg) close(); });
    $$("[data-close]", bg).forEach((b) => b.addEventListener("click", close));
    onMount && onMount(bg, close);
    const f = $("input,textarea,select,button", bg); f && f.focus();
    return close;
  }
  function confirmBox(text, okLabel = "Đồng ý") {
    return new Promise((res) => modal(`<h2>Xin xác nhận</h2><p>${esc(text)}</p><div class="row end"><button class="btn gray" data-close>Không</button><button class="btn" id="ok">${esc(okLabel)}</button></div>`,
      (bg, close) => { $("#ok", bg).onclick = () => { close(); res(true); }; $$("[data-close]", bg).forEach((b) => b.addEventListener("click", () => res(false))); }));
  }

  /* ================= Trợ lý AI ================= */
  const AI_TASKS = {
    chinh_ta: "Sửa chính tả, dấu câu, viết hoa",
    de_doc: "Viết lại cho dễ đọc",
    sapo: "Viết đoạn tóm tắt (sapo)",
    tieu_de: "Gợi ý tiêu đề",
    kiem_tra: "Kiểm tra trước khi đăng",
    viet_tu_y: "Viết bài từ ý chính",
    chu_thich_anh: "Viết chú thích ảnh",
    hoi_dap: "Hỏi cách sử dụng",
    soan_tin: "Viết lại tin nhắn gửi hội viên"
  };
  const aiConnected = () => !!S.settings.aiEndpoint;
  const PROVIDERS = {
    claude: { ten: "Claude", hang: "Anthropic", mota: "Viết tiếng Việt mượt, cẩn trọng với thông tin y tế", mau: "#c96442" },
    openai: { ten: "ChatGPT", hang: "OpenAI", mota: "Đa năng, quen thuộc", mau: "#10a37f" },
    gemini: { ten: "Gemini", hang: "Google", mota: "Nhanh, mạnh về hình ảnh", mau: "#4b7bec" }
  };
  const curProvider = () => (PROVIDERS[S.settings.aiProvider] ? S.settings.aiProvider : "claude");
  const providerReady = (k) => !aiConnected() || !S.settings.providers || S.settings.providers[k] !== false;
  /* Ô chọn AI dạng thả xuống: chữ to, chấm màu, mô tả ngắn. */
  function aiPicker(onChange) {
    const k = curProvider(), P = PROVIDERS[k];
    const html = `<div class="ai-pick">
      <button type="button" class="ai-pick-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="Chọn trợ lý AI">
        <span class="dot" style="background:${P.mau}"></span><span class="nm"><b>${P.ten}</b><small>${P.hang}</small></span><span class="car" aria-hidden="true">▾</span>
      </button>
      <div class="ai-pick-list hidden" role="listbox" aria-label="Danh sách trợ lý AI">
        ${Object.entries(PROVIDERS).map(([id, p]) => `<button type="button" role="option" aria-selected="${id === k}" data-pv="${id}" class="ai-opt ${id === k ? "on" : ""}" ${providerReady(id) ? "" : "disabled"}>
          <span class="dot" style="background:${p.mau}"></span><span class="nm"><b>${p.ten} <small>· ${p.hang}</small></b><small>${providerReady(id) ? p.mota : "Chưa cài khóa trên máy chủ"}</small></span><span class="ck" aria-hidden="true">${id === k ? "✔" : ""}</span></button>`).join("")}
      </div></div>`;
    const mount = (root) => {
      const wrap = $(".ai-pick", root); if (!wrap) return;
      const btn = $(".ai-pick-btn", wrap), list = $(".ai-pick-list", wrap);
      const toggle = (open) => { list.classList.toggle("hidden", !open); btn.setAttribute("aria-expanded", open); };
      btn.onclick = (e) => { e.stopPropagation(); toggle(list.classList.contains("hidden")); };
      document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) toggle(false); });
      wrap.addEventListener("keydown", (e) => { if (e.key === "Escape") { toggle(false); btn.focus(); } });
      $$("[data-pv]", wrap).forEach((o) => o.onclick = () => {
        S.settings.aiProvider = o.dataset.pv; save(); log("Chọn trợ lý AI", PROVIDERS[o.dataset.pv].ten);
        const P2 = PROVIDERS[o.dataset.pv];
        $(".dot", btn).style.background = P2.mau; $(".nm", btn).innerHTML = `<b>${P2.ten}</b><small>${P2.hang}</small>`;
        $$("[data-pv]", wrap).forEach((x) => { const on = x === o; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); $(".ck", x).textContent = on ? "✔" : ""; });
        toggle(false); toast("Đã chọn " + P2.ten + "."); onChange && onChange(o.dataset.pv);
      });
    };
    return { html, mount };
  }
  async function refreshProviders() {
    if (!aiConnected()) return;
    try {
      const r = await fetch(S.settings.aiEndpoint, { headers: S.settings.aiToken ? { Authorization: "Bearer " + S.settings.aiToken } : {} });
      if (r.ok) { S.settings.providers = (await r.json()).providers; save(); }
    } catch (e) { /* giữ trạng thái cũ */ }
  }
  async function ai(task, text, image) {
    if (aiConnected()) {
      const r = await fetch(S.settings.aiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(S.settings.aiToken ? { Authorization: "Bearer " + S.settings.aiToken } : {}) },
        body: JSON.stringify({ provider: curProvider(), task, text, image })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Máy chủ AI báo lỗi " + r.status);
      log("Dùng trợ lý AI", PROVIDERS[curProvider()].ten + " · " + AI_TASKS[task]);
      return j.text;
    }
    await new Promise((r) => setTimeout(r, 500));
    return demoAI(task, text, image);
  }
  /* Chế độ thử khi chưa nối máy chủ AI: xử lý đơn giản ngay trên máy, ghi rõ là bản thử. */
  function demoAI(task, text) {
    const tag = "\n\n— (Chế độ thử: chưa nối máy chủ AI nên " + PROVIDERS[curProvider()].ten + " chưa trả lời thật. Vào Cài đặt để kết nối.)";
    const sentences = (text || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?…])\s+/).filter(Boolean);
    switch (task) {
      case "chinh_ta": {
        let t = (text || "").replace(/[ \t]+/g, " ").replace(/\s+([,.;:!?])/g, "$1").replace(/([,.;:!?])(?=[^\s\d"”)])/g, "$1 ");
        t = t.replace(/(^|[.!?]\s+|\n\s*)([a-zà-ỹđ])/g, (m, a, b) => a + b.toUpperCase());
        return t;
      }
      case "de_doc": return sentences.map((s) => "• " + s).join("\n") + tag;
      case "sapo": return sentences.slice(0, 2).join(" ") + tag;
      case "tieu_de": {
        const base = sentences[0]?.replace(/[.!?]$/, "") || "Tin hoạt động Hội";
        return ["1. " + base, "2. VACHE: " + base, "3. " + base + " — lan tỏa sức khỏe cộng đồng"].join("\n") + tag;
      }
      case "kiem_tra": {
        const risky = ["chữa khỏi", "khỏi hẳn", "thần dược", "đặc trị", "100%", "thay thế thuốc", "không cần đi viện", "tuyệt đối an toàn", "cam kết khỏi", "trị dứt điểm"];
        const found = risky.filter((w) => (text || "").toLowerCase().includes(w));
        const out = [];
        out.push(found.length ? "⚠️ Có cụm từ dễ vi phạm quy định quảng cáo y tế / thực phẩm chức năng: " + found.map((f) => "“" + f + "”").join(", ") + ". Nên sửa hoặc bỏ." : "✅ Không thấy cụm từ quảng cáo y tế sai quy định thường gặp.");
        if ((text || "").length < 300) out.push("ℹ️ Bài khá ngắn — nên thêm thời gian, địa điểm, đơn vị tổ chức, số người tham gia.");
        if (!/\d{1,2}\/\d{1,2}/.test(text || "")) out.push("ℹ️ Chưa thấy ngày tháng cụ thể trong bài.");
        return out.join("\n") + tag;
      }
      case "viet_tu_y": return "<p>" + sentences.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join("</p><p>") + "</p>";
      case "chu_thich_anh": return "Ảnh: Hoạt động của Hội Giáo dục Chăm sóc Sức khỏe Cộng đồng Việt Nam." + tag;
      case "hoi_dap": return faq(text) + tag;
      case "soan_tin": return (text || "").replace(/\s+/g, " ").trim() + tag;
    }
    return text;
  }
  function faq(q) {
    q = (q || "").toLowerCase();
    if (/đăng|viết bài|bài mới/.test(q)) return "Để đăng bài:\n1. Bấm nút đỏ “Viết bài mới”.\n2. Gõ hoặc bấm 🎤 để nói nội dung.\n3. Bấm “Sửa chính tả” ở khung vàng bên phải.\n4. Bấm “Gửi duyệt”. Tổng biên tập duyệt xong, bài sẽ lên trang web.";
    if (/ảnh|hình/.test(q)) return "Để thêm ảnh: bấm vào ô “Ảnh đại diện” hoặc nút 🖼 trên thanh công cụ. Chọn ảnh trong máy, có thể xoay, làm sáng, cắt khung. Hệ thống tự thu nhỏ ảnh để trang tải nhanh.";
    if (/hội viên|kết nạp/.test(q)) return "Vào mục “Hội viên” bên trái. Bấm “Thêm hội viên”, điền họ tên, chọn Loại hội viên, Chức danh, Đơn vị. Hồ sơ mới ở trạng thái “Chờ duyệt” cho đến khi người có quyền duyệt.";
    if (/quyền|tài khoản|mật khẩu/.test(q)) return "Chỉ Quản trị hệ thống mới thêm tài khoản và phân quyền. Vào mục “Phân quyền”, bấm “Thêm tài khoản”, chọn vai trò phù hợp.";
    if (/duyệt/.test(q)) return "Tổng biên tập vào mục “Duyệt bài”, bấm “Xem” để đọc, rồi chọn “Duyệt & đăng” hoặc “Trả lại” kèm lời nhắn cho người viết.";
    return "Chủ đề hay hỏi: đăng bài, thêm ảnh, kết nạp hội viên, duyệt bài, phân quyền. Gọi Văn phòng TW Hội: 0868 871 676 nếu cần người hỗ trợ trực tiếp.";
  }

  /* ================= Nhập liệu bằng giọng nói ================= */
  function dictate(btn, onText) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast("Trình duyệt này chưa hỗ trợ nói thành chữ. Hãy dùng Chrome hoặc Edge."); return; }
    if (btn._rec) { btn._rec.stop(); return; }
    const rec = new SR(); rec.lang = "vi-VN"; rec.continuous = true; rec.interimResults = false;
    rec.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim()); };
    rec.onend = () => { btn.classList.remove("on"); btn._rec = null; btn.textContent = btn._label; };
    rec.onerror = (e) => toast(e.error === "not-allowed" ? "Hãy cho phép dùng micro trong trình duyệt." : "Không nghe rõ, xin nói lại.");
    btn._label = btn.textContent; btn._rec = rec; btn.classList.add("on"); btn.textContent = "⏹ Đang nghe… bấm để dừng"; rec.start();
  }

  /* ================= Xử lý ảnh ================= */
  function pickImage() {
    return new Promise((res) => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.onchange = () => res(i.files[0]); i.click(); });
  }
  async function imageEditor(file) {
    const url = URL.createObjectURL(file);
    const img = new Image(); img.src = url; await img.decode();
    return new Promise((resolve) => {
      const st = { rot: 0, bright: 100, contrast: 100, ratio: "goc" };
      modal(`<h2>🖼 Chỉnh ảnh</h2>
        <canvas id="cv" style="max-width:100%;border-radius:12px;background:#eee;display:block;margin:0 auto 12px"></canvas>
        <div class="row">
          <button class="btn yellow sm" id="auto">✨ Tự làm đẹp</button>
          <button class="btn gray sm" id="rot">↻ Xoay</button>
          <select class="inp" id="ratio" style="max-width:220px;min-height:42px"><option value="goc">Giữ khung gốc</option><option value="16:9">Khung ngang 16:9</option><option value="4:3">Khung 4:3</option><option value="1:1">Khung vuông</option></select>
        </div>
        <label class="f">Độ sáng</label><input type="range" id="br" min="50" max="160" value="100" style="width:100%">
        <label class="f">Độ tương phản</label><input type="range" id="ct" min="50" max="160" value="100" style="width:100%">
        <p class="lead" id="sz"></p>
        <div class="row end"><button class="btn gray" data-close>Hủy</button><button class="btn" id="ok">✔ Dùng ảnh này</button></div>`,
        (bg, close) => {
          const cv = $("#cv", bg), ctx = cv.getContext("2d");
          function draw(maxW = 1600) {
            const r = st.rot % 180 !== 0; let w = r ? img.height : img.width, h = r ? img.width : img.height;
            let sx = 0, sy = 0, sw = w, sh = h;
            if (st.ratio !== "goc") { const [a, b] = st.ratio.split(":").map(Number); const target = a / b; if (w / h > target) { sw = h * target; sx = (w - sw) / 2; } else { sh = w / target; sy = (h - sh) / 2; } }
            const scale = Math.min(1, maxW / sw);
            const tmp = document.createElement("canvas"); tmp.width = w; tmp.height = h; const t = tmp.getContext("2d");
            t.translate(w / 2, h / 2); t.rotate((st.rot * Math.PI) / 180); t.drawImage(img, -img.width / 2, -img.height / 2);
            cv.width = Math.round(sw * scale); cv.height = Math.round(sh * scale);
            ctx.filter = `brightness(${st.bright}%) contrast(${st.contrast}%)`;
            ctx.drawImage(tmp, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
            $("#sz", bg).textContent = `Ảnh gốc: ${(file.size / 1024).toFixed(0)} KB · Kích thước lưu: ${cv.width}×${cv.height}px (tự nén nhẹ để trang tải nhanh)`;
          }
          draw();
          $("#rot", bg).onclick = () => { st.rot = (st.rot + 90) % 360; draw(); };
          $("#auto", bg).onclick = () => { st.bright = 110; st.contrast = 112; $("#br", bg).value = 110; $("#ct", bg).value = 112; draw(); };
          $("#ratio", bg).onchange = (e) => { st.ratio = e.target.value; draw(); };
          $("#br", bg).oninput = (e) => { st.bright = +e.target.value; draw(); };
          $("#ct", bg).oninput = (e) => { st.contrast = +e.target.value; draw(); };
          $("#ok", bg).onclick = () => { draw(1200); const data = cv.toDataURL("image/webp", 0.8); URL.revokeObjectURL(url); close(); resolve(data); };
          $$("[data-close]", bg).forEach((b) => b.addEventListener("click", () => resolve(null)));
        });
    });
  }

  /* ================= Khung trang ================= */
  const NAV = [
    ["Công việc", null],
    ["tong-quan", "🏠", "Trang chính", null],
    ["bai-viet", "📝", "Bài viết", "post.create"],
    ["duyet", "✅", "Duyệt bài", "post.approve"],
    ["Hội viên & tổ chức", null],
    ["hoi-vien", "👥", "Hội viên", "member.view"],
    ["doanh-nghiep", "🏢", "Doanh nghiệp", "member.view"],
    ["to-chuc", "🏛", "Cơ cấu tổ chức", "member.view"],
    ["hoi-phi", "💰", "Hội phí", "member.fee"],
    ["lien-lac", "✉️", "Liên lạc & nhắc phí", "member.message"],
    ["bao-cao", "📊", "Báo cáo & thống kê", "report.view"],
    ["Hệ thống", null],
    ["phan-quyen", "🔐", "Phân quyền", "user.manage"],
    ["nhat-ky", "📜", "Nhật ký", "log.view"],
    ["cai-dat", "⚙️", "Cài đặt", null]
  ];
  function shell(route) {
    const u = me();
    const pending = S.posts.filter((p) => p.status === "pending").length;
    const pendingHV = S.members.filter((m) => m.trangThai === "cho-duyet").length;
    const nav = NAV.map((n, i) => {
      if (n[1] === null) { const next = NAV.slice(i + 1); const end = next.findIndex((x) => x[1] === null); const items = end < 0 ? next : next.slice(0, end); return items.some((x) => !x[3] || can(x[3])) ? `<div class="grp">${n[0]}</div>` : ""; }
      const [id, ic, label, perm] = n; if (perm && !can(perm)) return "";
      const badge = id === "duyet" && pending ? `<span class="badge">${pending}</span>` : id === "hoi-vien" && pendingHV && can("member.approve") ? `<span class="badge">${pendingHV}</span>` : "";
      return `<a href="#/${id}" class="${route === id ? "on" : ""}"><span class="ic">${ic}</span>${label}${badge}</a>`;
    }).join("");
    return `<header class="topbar">
        <button class="iconbtn menu-toggle" id="menuBtn" aria-label="Mở menu">☰</button>
        <img src="../brand/vache-logo-128.webp" alt="Logo VACHE">
        <div><div class="t1">QUẢN TRỊ TRANG WEB VACHE</div><div class="t2">Hội Giáo dục Chăm sóc Sức khỏe Cộng đồng Việt Nam</div></div>
        <div class="sp"></div>
        <a class="iconbtn" href="../" target="_blank" rel="noopener" style="text-decoration:none;display:inline-flex;align-items:center">🌐 <span style="margin-left:6px">Xem trang web</span></a>
        <div class="who"><span><b>${esc(u.ten)}</b>${esc(roleName(u.role))}</span><div class="avatar" style="background:${SEED.roles[u.role].mau};width:44px;height:44px">${initials(u.ten)}</div></div>
        <button class="iconbtn" id="logout">Thoát</button>
      </header>
      <div class="layout"><nav class="side" id="side" aria-label="Menu chính">${nav}</nav><main id="main"></main></div>
      <button class="help-fab" id="helpFab">❓ Hỏi trợ lý</button>`;
  }

  /* ================= Đăng nhập ================= */
  function viewLogin() {
    document.body.innerHTML = `<div class="login"><div class="box">
      <div class="head"><img src="../brand/vache-logo-256.webp" alt="Logo VACHE"><div><h1>Quản trị trang web VACHE</h1><p class="lead" style="margin:0">Chọn tài khoản của mình để bắt đầu</p></div></div>
      <div class="notice y">ℹ️ <div><b>Bản trình diễn.</b> Bản chính thức sẽ đăng nhập bằng số điện thoại + mã OTP gửi qua Zalo/SMS — không phải nhớ mật khẩu.</div></div>
      <div class="grid g2">${S.users.filter((u) => u.active).map((u) => `<button class="acc" data-id="${u.id}"><div class="avatar" style="background:${SEED.roles[u.role].mau}">${initials(u.ten)}</div><div><b>${esc(u.ten)}</b><span>${esc(roleName(u.role))} · ${esc(u.donvi)}</span></div></button>`).join("")}</div>
    </div></div>`;
    $$(".acc").forEach((b) => b.onclick = () => { S.session = b.dataset.id; save(); log("Đăng nhập"); location.hash = "#/tong-quan"; render(); });
  }

  /* ================= Trang chính ================= */
  function viewHome(m) {
    const u = me();
    const myPosts = S.posts.filter((p) => p.author === u.id);
    const pending = S.posts.filter((p) => p.status === "pending");
    const returned = myPosts.filter((p) => p.status === "rejected");
    const hour = new Date().getHours();
    const greet = hour < 11 ? "Chào buổi sáng" : hour < 14 ? "Chào buổi trưa" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";
    const tiles = [];
    if (can("post.create")) tiles.push(`<button class="tile primary" data-go="#/soan/moi"><span class="ic">✍️</span><b>Viết bài mới</b><span>Gõ chữ hoặc nói vào micro, trợ lý AI sửa giúp</span></button>`);
    if (can("post.approve")) tiles.push(`<button class="tile" data-go="#/duyet"><span class="ic">✅</span><b>Duyệt bài (${pending.length})</b><span>Bài đang chờ được đăng lên trang web</span></button>`);
    if (can("member.edit")) tiles.push(`<button class="tile" data-go="#/hoi-vien?them=1"><span class="ic">➕</span><b>Thêm hội viên</b><span>Nhập hồ sơ cá nhân hoặc tổ chức</span></button>`);
    if (can("member.view")) tiles.push(`<button class="tile" data-go="#/hoi-vien"><span class="ic">👥</span><b>Danh sách hội viên</b><span>Tìm, lọc theo loại, chức danh, đơn vị</span></button>`);
    tiles.push(`<button class="tile" id="askTile"><span class="ic">💬</span><b>Hỏi trợ lý</b><span>Không biết làm gì? Hỏi bằng lời nói</span></button>`);
    m.innerHTML = `<h1>${greet}, ${esc(u.ten)}!</h1><p class="lead">Hôm nay ${new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}. Chọn việc cần làm:</p>
      ${returned.length ? `<div class="notice r">↩️ <div>Có <b>${returned.length}</b> bài của mình bị trả lại kèm lời nhắn. <a href="#/bai-viet">Xem ngay</a></div></div>` : ""}
      <div class="grid g3">${tiles.join("")}</div>
      <div class="sec-title"><h2>Số liệu nhanh</h2></div>
      <div class="grid g4">
        ${can("member.view") ? stat("👥", "Hội viên", S.members.filter((x) => x.trangThai === "hoat-dong").length) + stat("⏳", "Hồ sơ chờ duyệt", S.members.filter((x) => x.trangThai === "cho-duyet").length) + stat("💰", "Chưa đóng hội phí", S.members.filter((x) => x.hoiPhi === "chua-dong").length) : stat("🗂", "Bài của tôi", myPosts.length) + stat("📤", "Đã đăng", myPosts.filter((x) => x.status === "published").length)}
        ${stat("📝", "Bài chờ duyệt", pending.length)}
      </div>`;
    $$("[data-go]", m).forEach((b) => b.onclick = () => location.hash = b.dataset.go);
    $("#askTile", m).onclick = openAssistant;
  }
  const stat = (ic, lb, v) => `<div class="card stat"><div class="ic">${ic}</div><div class="lb">${lb}</div><div class="v">${v}</div></div>`;

  /* ================= Bài viết ================= */
  const ST = { draft: ["Bản nháp", "t-draft"], pending: ["Chờ duyệt", "t-pending"], rejected: ["Bị trả lại", "t-rej"], published: ["Đã đăng", "t-ok"] };
  const stTag = (s) => `<span class="tag ${ST[s][1]}">${ST[s][0]}</span>`;
  let siteIndex = null;
  async function loadSiteIndex() {
    if (siteIndex) return siteIndex;
    try { const r = await fetch("../search-index.json"); siteIndex = (await r.json()).filter((x) => x[0] === "bai"); } catch (e) { siteIndex = []; }
    return siteIndex;
  }
  function viewPosts(m, q) {
    const u = me(); const f = q.get("loc") || "cua-toi";
    const list = S.posts.filter((p) => f === "tat-ca" ? can("post.edit_any") || p.author === u.id : f === "cua-toi" ? p.author === u.id : p.status === f && (can("post.edit_any") || p.author === u.id)).sort((a, b) => b.updated - a.updated);
    m.innerHTML = `<div class="row"><div><h1>Bài viết</h1><p class="lead">Viết bài → Gửi duyệt → Tổng biên tập duyệt → Lên trang web</p></div><div class="sp"></div><a class="btn" href="#/soan/moi">✍️ Viết bài mới</a></div>
      <div class="filters">${[["cua-toi", "Bài của tôi"], ["draft", "Bản nháp"], ["pending", "Chờ duyệt"], ["rejected", "Bị trả lại"], ["published", "Đã đăng"], ...(can("post.edit_any") ? [["tat-ca", "Tất cả"]] : [])].map(([k, l]) => `<a class="chip ${f === k ? "on" : ""}" href="#/bai-viet?loc=${k}" style="text-decoration:none;color:inherit">${l}</a>`).join("")}</div>
      ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tiêu đề</th><th>Chuyên mục</th><th>Trạng thái</th><th>Cập nhật</th><th></th></tr></thead><tbody>
      ${list.map((p) => `<tr><td><b>${esc(p.title || "(Chưa có tiêu đề)")}</b>${p.status === "rejected" && p.note ? `<div class="tag t-rej" style="margin-top:6px;white-space:normal">Lời nhắn: ${esc(p.note)}</div>` : ""}</td><td>${esc(p.cat)}</td><td>${stTag(p.status)}</td><td>${fmtDate(p.updated)}</td><td><a class="btn sm ghost" href="#/soan/${p.id}">${p.status === "published" || p.status === "pending" ? "Xem" : "Sửa"}</a></td></tr>`).join("")}
      </tbody></table></div>` : `<div class="card"><p>Chưa có bài nào ở mục này.</p></div>`}
      <div class="sec-title"><h2>Bài đã có trên trang web</h2></div>
      <input class="inp" id="siteQ" placeholder="🔍 Tìm trong 500 bài đang có trên trang web…">
      <div id="siteList" style="margin-top:12px"></div>`;
    const renderSite = async () => {
      const idx = await loadSiteIndex(); const qq = $("#siteQ", m).value.toLowerCase().trim();
      const rows = idx.filter((x) => !qq || (x[1] + " " + x[4]).toLowerCase().includes(qq)).slice(0, 12);
      $("#siteList", m).innerHTML = `<div class="tbl-wrap"><table class="tbl"><tbody>${rows.map((x) => `<tr><td style="width:96px">${x[5] ? `<img src="..${esc(x[5])}" alt="" style="width:88px;height:56px;object-fit:cover;border-radius:8px">` : ""}</td><td><b>${esc(x[1])}</b><div class="lead" style="margin:0;font-size:.8em">${esc(x[3])}</div></td><td style="white-space:nowrap"><a class="btn sm gray" href="..${esc(x[2])}" target="_blank" rel="noopener">Xem</a> ${can("post.edit_any") ? `<button class="btn sm ghost" data-copy="${esc(x[2])}">Sửa bài này</button>` : ""}</td></tr>`).join("")}</tbody></table></div><p class="lead">Hiển thị ${rows.length} / ${idx.length} bài.</p>`;
      $$("[data-copy]", m).forEach((b) => b.onclick = () => {
        const x = idx.find((i) => i[2] === b.dataset.copy);
        const p = { id: uid("p-"), title: x[1], cat: x[3].split(" · ")[0], sapo: x[4].slice(0, 220), html: `<p>${esc(x[4])}</p>`, cover: x[5] ? ".." + x[5] : "", status: "draft", author: me().id, created: Date.now(), updated: Date.now(), note: "", history: [], sourceUrl: x[2] };
        S.posts.push(p); save(); log("Tạo bản sửa từ bài đã đăng", x[1]); location.hash = "#/soan/" + p.id;
      });
    };
    $("#siteQ", m).oninput = renderSite; renderSite();
  }

  function viewEditor(m, id) {
    const u = me();
    let p = id === "moi" ? null : S.posts.find((x) => x.id === id);
    if (id !== "moi" && !p) { m.innerHTML = "<p>Không tìm thấy bài.</p>"; return; }
    if (!p) p = { id: uid("p-"), title: "", cat: SEED.categories[0], sapo: "", html: "", cover: "", status: "draft", author: u.id, created: Date.now(), updated: Date.now(), note: "", history: [], _new: true };
    const readOnly = !(p.status === "draft" || p.status === "rejected") || (p.author !== u.id && !can("post.edit_any"));
    const picker = aiPicker();
    m.innerHTML = `<div class="row"><a href="#/bai-viet" class="btn gray sm">← Quay lại</a><div class="sp"></div>${stTag(p.status)}</div>
      <h1>${p._new ? "Viết bài mới" : readOnly ? "Xem bài" : "Sửa bài"}</h1>
      ${p.status === "rejected" && p.note ? `<div class="notice r">↩️ <div><b>Tổng biên tập nhắn:</b> ${esc(p.note)}</div></div>` : ""}
      ${readOnly && p.status === "pending" ? `<div class="notice i">⏳ <div>Bài đang chờ duyệt nên tạm khóa sửa.</div></div>` : ""}
      <div class="editor-wrap">
        <div>
          <label class="f" for="title">Tiêu đề bài</label>
          <div class="row" style="flex-wrap:nowrap"><input class="inp" id="title" value="${esc(p.title)}" placeholder="Ví dụ: Chi hội Hà Nội khám bệnh miễn phí cho người cao tuổi"><button class="btn gray mic-btn" data-target="title" title="Nói tiêu đề">🎤</button></div>
          <div class="grid g2">
            <div><label class="f" for="cat">Chuyên mục</label><select class="inp" id="cat">${SEED.categories.map((c) => `<option ${c === p.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
            <div><label class="f">Ảnh đại diện <small>(bấm để chọn)</small></label><div class="cover" id="cover">${p.cover ? `<img src="${esc(p.cover)}" alt="Ảnh đại diện">` : "📷 Bấm để chọn ảnh"}</div></div>
          </div>
          <label class="f" for="sapo">Tóm tắt (sapo) <small>— 2–3 câu đầu bài</small></label>
          <textarea class="inp" id="sapo" style="min-height:90px">${esc(p.sapo)}</textarea>
          <label class="f">Nội dung</label>
          <div class="toolbar" ${readOnly ? 'style="display:none"' : ""}>
            <button data-cmd="bold" title="Chữ đậm"><b>Đ</b></button><button data-cmd="italic" title="Chữ nghiêng"><i>N</i></button>
            <button data-cmd="formatBlock" data-val="h2" title="Tiêu đề phụ">T²</button><button data-cmd="insertUnorderedList" title="Danh sách">• —</button>
            <button id="insImg" title="Chèn ảnh">🖼 Ảnh</button>
            <button class="mic-btn" data-target="body" title="Nói thành chữ">🎤 Nói thành chữ</button>
            <button data-cmd="undo" title="Hoàn tác">↶ Hoàn tác</button>
          </div>
          <div class="rte" id="body" contenteditable="${!readOnly}" aria-label="Nội dung bài viết">${p.html}</div>
          <div class="row" style="margin-top:16px">
            ${!readOnly ? `<button class="btn gray" id="saveDraft">💾 Lưu nháp</button><button class="btn" id="submit">📤 Gửi duyệt</button>` : ""}
            <button class="btn gray" id="preview">👁 Xem trước</button>
            <button class="btn gray" id="export">⬇ Tải bản Markdown</button>
            ${!readOnly && !p._new ? `<button class="btn gray" id="del" style="color:var(--danger)">🗑 Xóa</button>` : ""}
          </div>
        </div>
        <aside class="ai-panel" aria-label="Trợ lý AI">
          <h3>🤖 Trợ lý AI</h3>
          <label class="f" style="margin:6px 0;font-size:.82em">Dùng trợ lý</label>
          ${picker.html}
          <p class="lead" style="font-size:.82em;margin:8px 0">${aiConnected() ? "Bấm một nút, xem kết quả, rồi bấm “Dùng kết quả này”." : "Đang ở chế độ thử (chưa nối máy chủ AI)."}</p>
          <button class="btn yellow" data-ai="chinh_ta">✔ Sửa chính tả, dấu câu</button>
          <button class="btn yellow" data-ai="de_doc">📖 Viết lại cho dễ đọc</button>
          <button class="btn yellow" data-ai="sapo">✂ Viết tóm tắt (sapo)</button>
          <button class="btn yellow" data-ai="tieu_de">💡 Gợi ý tiêu đề</button>
          <button class="btn yellow" data-ai="kiem_tra">🛡 Kiểm tra trước khi đăng</button>
          <button class="btn yellow" data-ai="chu_thich_anh">🖼 Viết chú thích ảnh đại diện</button>
          <hr style="border:0;border-top:1px solid #f0d860;margin:12px 0">
          <label class="f" for="ideas" style="margin-top:0">Viết bài từ ý chính</label>
          <textarea class="inp" id="ideas" style="min-height:90px" placeholder="Gõ hoặc nói vài ý: ai, làm gì, ở đâu, khi nào…"></textarea>
          <button class="btn gray sm mic-btn" data-target="ideas">🎤 Nói ý chính</button><button class="btn sm" data-ai="viet_tu_y">✍️ Viết thành bài</button>
          <div class="ai-out hidden" id="aiOut"></div>
          <div class="row hidden" id="aiAct" style="margin-top:8px"><button class="btn green sm" id="aiUse">✔ Dùng kết quả này</button><button class="btn gray sm" id="aiDrop">Bỏ qua</button></div>
        </aside>
      </div>`;
    const body = $("#body", m);
    picker.mount(m);
    const collect = () => { p.title = $("#title", m).value.trim(); p.cat = $("#cat", m).value; p.sapo = $("#sapo", m).value.trim(); p.html = body.innerHTML; p.updated = Date.now(); };
    const persist = () => { delete p._new; if (!S.posts.includes(p)) S.posts.push(p); save(); };
    $$("[data-cmd]", m).forEach((b) => b.onclick = () => { body.focus(); document.execCommand(b.dataset.cmd, false, b.dataset.val || null); });
    $$(".mic-btn", m).forEach((b) => b.onclick = () => dictate(b, (t) => {
      const tg = b.dataset.target;
      if (tg === "body") { body.focus(); document.execCommand("insertText", false, (body.innerText.trim() ? " " : "") + t); }
      else { const el = $("#" + tg, m); el.value = (el.value ? el.value + " " : "") + t; }
    }));
    if (!readOnly) $("#cover", m).onclick = async () => { const f = await pickImage(); if (!f) return; const d = await imageEditor(f); if (d) { p.cover = d; $("#cover", m).innerHTML = `<img src="${d}" alt="Ảnh đại diện">`; } };
    const ins = $("#insImg", m); if (ins) ins.onclick = async () => { const f = await pickImage(); if (!f) return; const d = await imageEditor(f); if (d) { body.focus(); document.execCommand("insertHTML", false, `<p><img src="${d}" alt=""></p>`); } };

    let pending = null;
    $$("[data-ai]", m).forEach((b) => b.onclick = async () => {
      const task = b.dataset.ai; collect();
      const text = task === "viet_tu_y" ? $("#ideas", m).value : task === "sapo" || task === "tieu_de" || task === "kiem_tra" ? `${p.title}\n\n${body.innerText}` : body.innerText;
      if (task !== "chu_thich_anh" && !text.trim()) { toast("Chưa có nội dung để trợ lý xử lý."); return; }
      if (task === "chu_thich_anh" && !p.cover) { toast("Hãy chọn ảnh đại diện trước."); return; }
      const out = $("#aiOut", m); out.classList.remove("hidden"); out.textContent = "⏳ Trợ lý đang làm…"; $("#aiAct", m).classList.add("hidden");
      try {
        const res = await ai(task, text, task === "chu_thich_anh" && p.cover.startsWith("data:") ? p.cover : undefined);
        pending = { task, res }; out.innerHTML = task === "viet_tu_y" ? res : esc(res);
        $("#aiAct", m).classList.toggle("hidden", readOnly || task === "kiem_tra");
      } catch (e) { out.textContent = "❌ " + e.message; }
    });
    const aiUse = $("#aiUse", m); if (aiUse) aiUse.onclick = () => {
      if (!pending) return; const { task, res } = pending; const clean = res.replace(/\n\n— \(Chế độ thử[\s\S]*$/, "");
      if (task === "chinh_ta" || task === "de_doc") body.innerHTML = clean.split(/\n+/).map((l) => `<p>${esc(l)}</p>`).join("");
      else if (task === "viet_tu_y") body.innerHTML = clean;
      else if (task === "sapo") $("#sapo", m).value = clean;
      else if (task === "tieu_de") $("#title", m).value = (clean.split("\n")[0] || "").replace(/^\d+\.\s*/, "");
      else if (task === "chu_thich_anh") body.insertAdjacentHTML("afterbegin", `<p><i>${esc(clean)}</i></p>`);
      $("#aiOut", m).classList.add("hidden"); $("#aiAct", m).classList.add("hidden"); toast("Đã áp dụng. Nếu chưa ưng, bấm ↶ Hoàn tác hoặc sửa tay.");
    };
    const aiDrop = $("#aiDrop", m); if (aiDrop) aiDrop.onclick = () => { $("#aiOut", m).classList.add("hidden"); $("#aiAct", m).classList.add("hidden"); };

    const sd = $("#saveDraft", m); if (sd) sd.onclick = () => { collect(); persist(); log("Lưu nháp", p.title); toast("Đã lưu nháp."); location.hash = "#/soan/" + p.id; };
    const sb = $("#submit", m); if (sb) sb.onclick = async () => {
      collect(); if (!p.title) { toast("Bài cần có tiêu đề."); $("#title", m).focus(); return; }
      if (body.innerText.trim().length < 50) { toast("Nội dung còn quá ngắn."); return; }
      if (!(await confirmBox("Gửi bài này cho Tổng biên tập duyệt?", "Gửi duyệt"))) return;
      p.status = "pending"; p.note = ""; p.history.push({ t: Date.now(), by: u.ten, act: "Gửi duyệt" }); persist(); log("Gửi duyệt bài", p.title); toast("Đã gửi duyệt. Cảm ơn!"); location.hash = "#/bai-viet";
    };
    $("#preview", m).onclick = () => { collect(); previewPost(p); };
    $("#export", m).onclick = () => { collect(); downloadMarkdown(p); };
    const del = $("#del", m); if (del) del.onclick = async () => { if (await confirmBox("Xóa hẳn bài này? Không lấy lại được.", "Xóa")) { S.posts = S.posts.filter((x) => x !== p); save(); log("Xóa bài", p.title); location.hash = "#/bai-viet"; } };
  }
  function previewPost(p, actions) {
    return modal(`<div class="row"><span class="tag t-info">${esc(p.cat)}</span>${stTag(p.status)}<div class="sp"></div><button class="btn gray sm" data-close>Đóng ✕</button></div>
      <h1 style="color:var(--brand-ink)">${esc(p.title)}</h1>
      ${p.cover ? `<img src="${esc(p.cover)}" alt="" style="width:100%;border-radius:12px;margin:8px 0">` : ""}
      ${p.sapo ? `<p><b>${esc(p.sapo)}</b></p>` : ""}<div class="rte" style="border:0;padding:0;min-height:0">${p.html}</div>
      <p class="lead">Người viết: ${esc(S.users.find((x) => x.id === p.author)?.ten || "")} · ${fmtDate(p.updated)}</p>${actions || ""}`, null);
  }
  function slugify(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function downloadMarkdown(p) {
    const tmp = document.createElement("div"); tmp.innerHTML = p.html;
    const md = `---\ntitle: "${p.title.replace(/"/g, '\\"')}"\nslug: ${slugify(p.title)}\ncategory: "${p.cat}"\ndescription: "${p.sapo.replace(/"/g, '\\"')}"\ndate: ${new Date(p.updated).toISOString()}\n---\n\n${[...tmp.childNodes].map((n) => n.nodeName === "H2" ? "## " + n.textContent : n.textContent).filter(Boolean).join("\n\n")}\n`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" })); a.download = slugify(p.title || "bai-viet") + ".md"; a.click();
  }

  /* ================= Duyệt bài ================= */
  function viewApprove(m) {
    const list = S.posts.filter((p) => p.status === "pending").sort((a, b) => a.updated - b.updated);
    const done = S.posts.filter((p) => p.status === "published").sort((a, b) => b.updated - a.updated).slice(0, 8);
    m.innerHTML = `<h1>Duyệt bài</h1><p class="lead">Đọc bài, rồi chọn <b>Duyệt & đăng</b> hoặc <b>Trả lại</b> kèm lời nhắn cho người viết.</p>
      ${list.length ? list.map((p) => `<div class="card" style="margin-bottom:14px"><div class="row"><div style="flex:1;min-width:240px"><span class="tag t-info">${esc(p.cat)}</span><h2 style="margin:.4em 0">${esc(p.title)}</h2><div class="lead" style="margin:0">Người viết: ${esc(S.users.find((x) => x.id === p.author)?.ten || "")} · gửi lúc ${fmtDate(p.updated)}</div></div>
        <div class="row"><button class="btn gray" data-view="${p.id}">👁 Đọc bài</button><button class="btn yellow" data-check="${p.id}">🛡 AI kiểm tra</button><button class="btn ghost" data-rej="${p.id}">↩ Trả lại</button>${can("post.publish") ? `<button class="btn green" data-ok="${p.id}">✔ Duyệt & đăng</button>` : ""}</div></div><div class="ai-out hidden" id="chk-${p.id}"></div></div>`).join("") : `<div class="card"><p>🎉 Không còn bài nào chờ duyệt.</p></div>`}
      <div class="sec-title"><h2>Vừa đăng</h2></div>
      ${done.length ? `<div class="tbl-wrap"><table class="tbl"><tbody>${done.map((p) => `<tr><td><b>${esc(p.title)}</b></td><td>${esc(p.cat)}</td><td>${fmtDate(p.updated)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="lead">Chưa có.</p>`}`;
    const find = (id) => S.posts.find((x) => x.id === id);
    $$("[data-view]", m).forEach((b) => b.onclick = () => previewPost(find(b.dataset.view)));
    $$("[data-check]", m).forEach((b) => b.onclick = async () => { const p = find(b.dataset.check); const o = $("#chk-" + p.id, m); o.classList.remove("hidden"); o.textContent = "⏳ Đang kiểm tra…"; const tmp = document.createElement("div"); tmp.innerHTML = p.html; try { o.textContent = await ai("kiem_tra", p.title + "\n\n" + tmp.innerText); } catch (e) { o.textContent = "❌ " + e.message; } });
    $$("[data-ok]", m).forEach((b) => b.onclick = async () => { const p = find(b.dataset.ok); if (!(await confirmBox(`Duyệt và đăng bài “${p.title}” lên trang web?`, "Duyệt & đăng"))) return; p.status = "published"; p.updated = Date.now(); p.history.push({ t: Date.now(), by: me().ten, act: "Duyệt & đăng" }); save(); log("Duyệt & đăng bài", p.title); toast("Đã duyệt. Bài được đưa vào hàng chờ xuất bản."); render(); });
    $$("[data-rej]", m).forEach((b) => b.onclick = () => { const p = find(b.dataset.rej); modal(`<h2>Trả lại bài</h2><p><b>${esc(p.title)}</b></p><label class="f" for="note">Lời nhắn cho người viết</label><textarea class="inp" id="note" placeholder="Ví dụ: Bổ sung tên đơn vị phối hợp và ảnh hoạt động."></textarea><div class="row" style="margin-top:8px"><button class="btn gray sm mic-btn">🎤 Nói</button></div><div class="row end"><button class="btn gray" data-close>Hủy</button><button class="btn" id="ok">↩ Trả lại</button></div>`, (bg, close) => {
      $(".mic-btn", bg).onclick = (e) => dictate(e.target, (t) => { $("#note", bg).value += (($("#note", bg).value ? " " : "") + t); });
      $("#ok", bg).onclick = () => { const n = $("#note", bg).value.trim(); if (!n) { toast("Xin ghi lời nhắn để người viết biết cần sửa gì."); return; } p.status = "rejected"; p.note = n; p.updated = Date.now(); p.history.push({ t: Date.now(), by: me().ten, act: "Trả lại: " + n }); save(); log("Trả lại bài", p.title); close(); render(); };
    }); });
  }

  /* ================= Hội viên ================= */
  const HP = { "da-dong": ["Đã đóng", "t-ok"], "chua-dong": ["Chưa đóng", "t-pending"], mien: ["Miễn", "t-info"] };
  const TT = { "hoat-dong": ["Đang hoạt động", "t-ok"], "cho-duyet": ["Chờ duyệt", "t-pending"], "tam-dung": ["Tạm dừng", "t-draft"] };
  function scopeIds() {
    const u = me(); if (u.role === "quan_tri" || u.role === "xem" || u.role === "duyet_bai") return null;
    const root = S.donVi.find((d) => d.ten === u.donvi); if (!root) return null;
    const ids = new Set([root.id]); let grew = true;
    while (grew) { grew = false; S.donVi.forEach((d) => { if (ids.has(d.cha) && !ids.has(d.id)) { ids.add(d.id); grew = true; } }); }
    return ids;
  }
  const fstate = { q: "", loai: "", chuc: "", dv: "", hp: "", tt: "" };
  function viewMembers(m, q) {
    const scope = scopeIds();
    const all = S.members.filter((x) => !scope || scope.has(x.donVi));
    const sel = (id, label, opts) => `<select class="inp" id="${id}" style="max-width:240px" aria-label="${label}"><option value="">${label}: tất cả</option>${Object.entries(opts).map(([k, v]) => `<option value="${k}" ${fstate[id] === k ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`;
    m.innerHTML = `<div class="row"><div><h1>Hội viên</h1><p class="lead">${scope ? "Đang xem hội viên thuộc " + esc(me().donvi) + " và đơn vị cấp dưới." : "Toàn bộ hội viên của Hội."}</p></div><div class="sp"></div>
        ${can("member.edit") ? `<button class="btn" id="add">➕ Thêm hội viên</button>` : ""}<button class="btn gray" id="csv">⬇ Xuất Excel (CSV)</button>${can("member.edit") ? `<button class="btn gray" id="imp">⬆ Nhập từ Excel</button>` : ""}${can("member.message") ? `<a class="btn yellow" href="#/lien-lac?mau=hoi-phi">🔔 Nhắc hội phí</a>` : ""}</div>
      <div class="grid g3" style="margin-bottom:6px">
        ${["chinh-thuc", "danh-du", "lien-ket"].map((k) => `<div class="card stat"><div class="lb">${SEED.loaiHoiVien[k]}</div><div class="v">${all.filter((x) => x.loai === k).length}</div></div>`).join("")}
      </div>
      <div class="filters">
        <input class="inp" id="q" placeholder="🔍 Tìm tên, mã, số điện thoại…" value="${esc(fstate.q)}" style="max-width:320px">
        ${sel("loai", "Loại hội viên", SEED.loaiHoiVien)}
        ${sel("chuc", "Chức danh", Object.fromEntries(Object.entries(SEED.chucDanh).filter(([k]) => k)))}
        ${sel("dv", "Đơn vị", Object.fromEntries(S.donVi.filter((d) => !scope || scope.has(d.id)).map((d) => [d.id, d.ten])))}
        ${sel("hp", "Hội phí", Object.fromEntries(Object.entries(HP).map(([k, v]) => [k, v[0]])))}
        ${sel("tt", "Trạng thái", Object.fromEntries(Object.entries(TT).map(([k, v]) => [k, v[0]])))}
        <button class="btn gray sm" id="clr">Xóa lọc</button>
      </div>
      ${can("member.message") ? `<div class="bulk-bar" id="bulk"><span id="bulkN"></span><button class="btn gray sm" id="chonNo">☑ Chọn tất cả người chưa đóng phí</button><button class="btn gray sm" id="boChon">Bỏ chọn</button><div class="sp"></div><button class="btn yellow" id="nhacChon">🔔 Gửi nhắc phí cho người đã chọn</button></div>` : ""}
      <div id="tbl"></div>`;
    const draw = () => {
      const qq = fstate.q.toLowerCase();
      const rows = all.filter((x) => (!qq || (x.ten + x.id + x.sdt).toLowerCase().includes(qq)) && (!fstate.loai || x.loai === fstate.loai) && (!fstate.chuc || x.chucDanh === fstate.chuc) && (!fstate.dv || x.donVi === fstate.dv) && (!fstate.hp || x.hoiPhi === fstate.hp) && (!fstate.tt || x.trangThai === fstate.tt));
      $("#tbl", m).innerHTML = rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr>${can("member.message") ? `<th style="width:44px"><input type="checkbox" class="big-check" id="chonHet" aria-label="Chọn tất cả hội viên đang hiển thị"></th>` : ""}<th>Mã</th><th>Họ tên / Tổ chức</th><th>Loại hội viên</th><th>Chức danh</th><th>Đơn vị</th><th>Hội phí</th><th>Trạng thái</th><th></th></tr></thead><tbody>
        ${rows.map((x) => `<tr class="${chonHV.has(x.id) ? "sel" : ""}">${can("member.message") ? `<td><input type="checkbox" class="big-check" data-chon="${esc(x.id)}" ${chonHV.has(x.id) ? "checked" : ""} aria-label="Chọn ${esc(x.ten)}"></td>` : ""}<td>${esc(x.id)}</td><td><b>${esc(x.ten)}</b><div class="lead" style="margin:0;font-size:.8em">${x.chuThe === "to-chuc" ? "🏢 Tổ chức" : "👤 Cá nhân"}${x.sdt ? " · " + esc(x.sdt) : ""}</div></td><td>${esc(SEED.loaiHoiVien[x.loai])}</td><td>${esc(x.chucDanh ? SEED.chucDanh[x.chucDanh] : "—")}</td><td>${esc(donViName(x.donVi))}</td><td><span class="tag ${HP[x.hoiPhi][1]}">${HP[x.hoiPhi][0]}</span><div class="lead" style="margin:2px 0 0;font-size:.78em">${vnd(phaiThu(x).due)}</div>${x.hoiPhi === "chua-dong" && x.trangThai === "hoat-dong" && can("member.message") ? nutNhac(x) : ""}</td><td><span class="tag ${TT[x.trangThai][1]}">${TT[x.trangThai][0]}</span></td>
        <td style="white-space:nowrap">${x.trangThai === "cho-duyet" && can("member.approve") ? `<button class="btn sm green" data-appr="${x.id}">✔ Duyệt</button> ` : ""}${can("member.edit") ? `<button class="btn sm ghost" data-edit="${x.id}">Sửa</button>` : ""}</td></tr>`).join("")}
        </tbody></table></div><p class="lead">${rows.length} hội viên.</p>` : `<div class="card"><p>Không có hội viên nào khớp bộ lọc.</p></div>`;
      $$("[data-edit]", m).forEach((b) => b.onclick = () => memberForm(S.members.find((x) => x.id === b.dataset.edit)));
      ganNutNhac(m);
      const capNhat = () => { const n = chonHV.size; const bar = $("#bulk", m); if (!bar) return; bar.classList.toggle("on", n > 0); $("#bulkN", m).innerHTML = n ? `Đã chọn <b>${n}</b> hội viên` : "Tick ô bên trái để chọn nhiều hội viên"; const h = $("#chonHet", m); if (h) h.checked = rows.length > 0 && rows.every((x) => chonHV.has(x.id)); };
      $$("[data-chon]", m).forEach((c) => c.onchange = () => { c.checked ? chonHV.add(c.dataset.chon) : chonHV.delete(c.dataset.chon); c.closest("tr").classList.toggle("sel", c.checked); capNhat(); });
      const h = $("#chonHet", m); if (h) h.onchange = () => { rows.forEach((x) => h.checked ? chonHV.add(x.id) : chonHV.delete(x.id)); draw(); };
      capNhat();
      $$("[data-appr]", m).forEach((b) => b.onclick = () => { const x = S.members.find((y) => y.id === b.dataset.appr); x.trangThai = "hoat-dong"; save(); log("Duyệt kết nạp hội viên", x.ten); toast("Đã duyệt kết nạp " + x.ten); render(); });
    };
    $("#q", m).oninput = (e) => { fstate.q = e.target.value; draw(); };
    ["loai", "chuc", "dv", "hp", "tt"].forEach((k) => $("#" + k, m).onchange = (e) => { fstate[k] = e.target.value; draw(); });
    $("#clr", m).onclick = () => { Object.keys(fstate).forEach((k) => fstate[k] = ""); render(); };
    if ($("#bulk", m)) {
      $("#chonNo", m).onclick = () => { all.filter((x) => x.hoiPhi === "chua-dong" && x.trangThai === "hoat-dong").forEach((x) => chonHV.add(x.id)); draw(); };
      $("#boChon", m).onclick = () => { chonHV.clear(); draw(); };
      $("#nhacChon", m).onclick = () => { const chon = S.members.filter((x) => chonHV.has(x.id)); if (!chon.length) return toast("Xin tick chọn ít nhất một hội viên."); nhacHangLoat(chon); };
    }
    const add = $("#add", m); if (add) add.onclick = () => memberForm(null);
    $("#csv", m).onclick = () => exportCSV(all);
    const imp = $("#imp", m); if (imp) imp.onclick = importCSV;
    draw();
    if (q.get("them") && can("member.edit")) { history.replaceState(null, "", "#/hoi-vien"); memberForm(null); }
  }
  function memberForm(x) {
    const isNew = !x; const scope = scopeIds();
    x = x ? clone(x) : { id: "HV" + String(S.members.length + 1).padStart(4, "0"), ten: "", chuThe: "ca-nhan", loai: "chinh-thuc", chucDanh: "", donVi: scope ? [...scope][0] : "tw", tinh: "", sdt: "", email: "", namSinh: "", ketNap: new Date().toISOString().slice(0, 10), hoiPhi: "chua-dong", trangThai: "cho-duyet" };
    const opt = (o, v) => Object.entries(o).map(([k, l]) => `<option value="${k}" ${k === v ? "selected" : ""}>${esc(l)}</option>`).join("");
    modal(`<h2>${isNew ? "➕ Thêm hội viên" : "Sửa hồ sơ " + esc(x.id)}</h2>
      <div class="notice i" style="font-size:.82em">Theo đề xuất: tách rõ 3 nhóm — <b>Loại hội viên</b> · <b>Chức danh / nhiệm kỳ</b> · <b>Đơn vị tổ chức</b>.</div>
      <div class="grid g2">
        <div><label class="f">Là</label><select class="inp" id="chuThe">${opt({ "ca-nhan": "👤 Cá nhân", "to-chuc": "🏢 Tổ chức / doanh nghiệp" }, x.chuThe)}</select></div>
        <div><label class="f">Mã hội viên</label><input class="inp" id="id" value="${esc(x.id)}" ${isNew ? "" : "disabled"}></div>
      </div>
      <label class="f">Họ tên / Tên tổ chức</label><div class="row" style="flex-wrap:nowrap"><input class="inp" id="ten" value="${esc(x.ten)}"><button class="btn gray mic-btn" type="button">🎤</button></div>
      <div class="grid g3">
        <div><label class="f">① Loại hội viên</label><select class="inp" id="loai">${opt(SEED.loaiHoiVien, x.loai)}</select></div>
        <div><label class="f">② Chức danh</label><select class="inp" id="chucDanh">${opt(SEED.chucDanh, x.chucDanh)}</select></div>
        <div><label class="f">③ Đơn vị</label><select class="inp" id="donVi">${opt(Object.fromEntries(S.donVi.filter((d) => !scope || scope.has(d.id)).map((d) => [d.id, d.ten])), x.donVi)}</select></div>
      </div>
      <div class="grid g3">
        <div><label class="f">Số điện thoại</label><input class="inp" id="sdt" value="${esc(x.sdt)}" inputmode="tel"></div>
        <div><label class="f">Tỉnh / thành</label><input class="inp" id="tinh" value="${esc(x.tinh)}"></div>
        <div><label class="f">Năm sinh</label><input class="inp" id="namSinh" value="${esc(x.namSinh)}" inputmode="numeric"></div>
      </div>
      <div class="grid g3">
        <div><label class="f">Ngày kết nạp</label><input class="inp" type="date" id="ketNap" value="${esc(x.ketNap)}"></div>
        <div><label class="f">Hội phí năm nay</label><select class="inp" id="hoiPhi" ${can("member.fee") ? "" : "disabled"}>${opt(Object.fromEntries(Object.entries(HP).map(([k, v]) => [k, v[0]])), x.hoiPhi)}</select></div>
        <div><label class="f">Trạng thái</label><select class="inp" id="trangThai" ${can("member.approve") ? "" : "disabled"}>${opt(Object.fromEntries(Object.entries(TT).map(([k, v]) => [k, v[0]])), x.trangThai)}</select></div>
      </div>
      <div class="notice i" id="feeInfo" style="margin-top:14px"></div>
      <div class="row end" style="margin-top:18px"><button class="btn gray" data-close>Hủy</button><button class="btn" id="ok">💾 Lưu hồ sơ</button></div>`,
      (bg, close) => {
        $(".mic-btn", bg).onclick = (e) => dictate(e.currentTarget, (t) => { $("#ten", bg).value = t; });
        const fee = () => { const t = { ...x }; ["chuThe", "loai", "chucDanh", "namSinh", "hoiPhi"].forEach((k) => t[k] = $("#" + k, bg).value); const f = phaiThu(t); $("#feeInfo", bg).innerHTML = `💰 Hội phí năm ${S.feePolicy.nam}: <b>${vnd(f.due)}</b>${f.pct ? ` (mức gốc ${vnd(f.base)}, giảm ${f.pct}% — ${esc(f.lyDo)})` : ""}`; };
        ["chuThe", "loai", "chucDanh", "namSinh", "hoiPhi"].forEach((k) => $("#" + k, bg).addEventListener("input", fee)); fee();
        $("#ok", bg).onclick = () => {
          ["chuThe", "id", "ten", "loai", "chucDanh", "donVi", "sdt", "tinh", "namSinh", "ketNap", "hoiPhi", "trangThai"].forEach((k) => x[k] = $("#" + k, bg).value.trim());
          if (!x.ten) { toast("Xin nhập họ tên."); return; }
          if (isNew && S.members.some((y) => y.id === x.id)) { toast("Mã hội viên đã tồn tại."); return; }
          if (isNew) S.members.push(x); else Object.assign(S.members.find((y) => y.id === x.id), x);
          save(); log(isNew ? "Thêm hội viên" : "Sửa hồ sơ hội viên", x.ten); close(); toast("Đã lưu hồ sơ."); render();
        };
      });
  }
  const CSV_COLS = ["id", "ten", "chuThe", "loai", "chucDanh", "donVi", "tinh", "sdt", "email", "namSinh", "ketNap", "hoiPhi", "trangThai"];
  function exportCSV(rows) {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["Mã", "Họ tên", "Cá nhân/Tổ chức", "Loại hội viên", "Chức danh", "Đơn vị", "Tỉnh", "SĐT", "Email", "Năm sinh", "Ngày kết nạp", "Hội phí", "Trạng thái"];
    const body = rows.map((x) => [x.id, x.ten, x.chuThe === "to-chuc" ? "Tổ chức" : "Cá nhân", SEED.loaiHoiVien[x.loai], SEED.chucDanh[x.chucDanh] || "", donViName(x.donVi), x.tinh, x.sdt, x.email, x.namSinh, x.ketNap, HP[x.hoiPhi][0], TT[x.trangThai][0]].map(q).join(","));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + [head.map(q).join(","), ...body].join("\r\n")], { type: "text/csv;charset=utf-8" })); a.download = "hoi-vien-vache.csv"; a.click(); log("Xuất danh sách hội viên", rows.length + " dòng");
  }
  function importCSV() {
    modal(`<h2>⬆ Nhập hội viên từ Excel</h2><p>Trong Excel chọn <b>Lưu thành → CSV UTF-8</b>, các cột theo thứ tự:</p><p class="ai-out" style="white-space:normal">Mã, Họ tên, Cá nhân/Tổ chức, Loại hội viên, Chức danh, Đơn vị, Tỉnh, SĐT, Email, Năm sinh, Ngày kết nạp</p><p class="lead">Hệ thống tự kiểm tra trùng mã và trùng số điện thoại trước khi nhập. Hồ sơ nhập vào ở trạng thái “Chờ duyệt”.</p><input type="file" accept=".csv" id="f" class="inp"><div id="res"></div><div class="row end"><button class="btn gray" data-close>Đóng</button></div>`, (bg) => {
      $("#f", bg).onchange = async (e) => {
        const txt = (await e.target.files[0].text()).replace(/^\ufeff/, "");
        const lines = txt.split(/\r?\n/).filter(Boolean).slice(1).map((l) => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"')));
        const rev = (o, v) => Object.keys(o).find((k) => o[k] === v) || "";
        let added = 0, dup = 0;
        lines.forEach((c) => {
          if (!c[1]) return;
          if (S.members.some((y) => y.id === c[0] || (c[7] && y.sdt === c[7]))) { dup++; return; }
          S.members.push({ id: c[0] || "HV" + String(S.members.length + 1).padStart(4, "0"), ten: c[1], chuThe: /tổ chức/i.test(c[2]) ? "to-chuc" : "ca-nhan", loai: rev(SEED.loaiHoiVien, c[3]) || "chinh-thuc", chucDanh: rev(SEED.chucDanh, c[4]), donVi: S.donVi.find((d) => d.ten === c[5])?.id || "tw", tinh: c[6] || "", sdt: c[7] || "", email: c[8] || "", namSinh: c[9] || "", ketNap: c[10] || "", hoiPhi: "chua-dong", trangThai: "cho-duyet" });
          added++;
        });
        save(); log("Nhập hội viên từ Excel", `${added} thêm, ${dup} trùng`);
        $("#res", bg).innerHTML = `<div class="notice y">✔ Đã nhập <b>${added}</b> hồ sơ. Bỏ qua <b>${dup}</b> hồ sơ trùng.</div>`;
      };
    });
  }

  /* ================= Doanh nghiệp ================= */
  function viewBiz(m) {
    m.innerHTML = `<div class="row"><div><h1>Mạng lưới doanh nghiệp</h1><p class="lead">Kết nối doanh nghiệp hội viên VACHE</p></div><div class="sp"></div>${can("biz.edit") ? `<button class="btn" id="add">➕ Thêm doanh nghiệp</button>` : ""}</div>
      <input class="inp" id="q" placeholder="🔍 Tìm doanh nghiệp hoặc địa phương" style="margin-bottom:16px"><div class="grid g3" id="list"></div>`;
    const draw = () => {
      const qq = $("#q", m).value.toLowerCase();
      $("#list", m).innerHTML = S.businesses.filter((b) => !qq || (b.ten + b.tinh).toLowerCase().includes(qq)).map((b, i) => `<div class="card biz"><h3>🏢 ${esc(b.ten)}</h3><dl><dt>Mã tổ chức</dt><dd>${esc(b.ma)}</dd><dt>Địa phương</dt><dd>${esc(b.tinh)}</dd><dt>Đại diện</dt><dd>${esc(b.daiDien || "Chưa cập nhật")}</dd><dt>Hội viên</dt><dd>${b.hoiVien} hội viên</dd><dt>Website</dt><dd>${esc(b.web || "Chưa cập nhật")}</dd></dl>${can("biz.edit") ? `<button class="btn sm ghost" data-i="${S.businesses.indexOf(b)}">Sửa</button>` : ""}</div>`).join("");
      $$("[data-i]", m).forEach((btn) => btn.onclick = () => bizForm(S.businesses[+btn.dataset.i]));
    };
    $("#q", m).oninput = draw; const a = $("#add", m); if (a) a.onclick = () => bizForm(null); draw();
  }
  function bizForm(b) {
    const isNew = !b; b = b || { ma: "", ten: "", tinh: "", daiDien: "", hoiVien: 1, web: "" };
    modal(`<h2>${isNew ? "Thêm" : "Sửa"} doanh nghiệp</h2>${[["ten", "Tên doanh nghiệp"], ["ma", "Mã tổ chức"], ["tinh", "Địa phương"], ["daiDien", "Người đại diện"], ["web", "Website"]].map(([k, l]) => `<label class="f">${l}</label><input class="inp" id="${k}" value="${esc(b[k])}">`).join("")}<div class="row end" style="margin-top:16px"><button class="btn gray" data-close>Hủy</button><button class="btn" id="ok">💾 Lưu</button></div>`, (bg, close) => {
      $("#ok", bg).onclick = () => { ["ten", "ma", "tinh", "daiDien", "web"].forEach((k) => b[k] = $("#" + k, bg).value.trim()); if (!b.ten) return toast("Xin nhập tên."); if (isNew) S.businesses.push(b); save(); log(isNew ? "Thêm doanh nghiệp" : "Sửa doanh nghiệp", b.ten); close(); render(); };
    });
  }

  /* ================= Cơ cấu tổ chức ================= */
  function viewOrg(m) {
    const tree = (cha) => { const kids = S.donVi.filter((d) => d.cha === cha); return kids.length ? `<ul>${kids.map((d) => `<li><span class="org-node"><b>${esc(d.ten)}</b><span class="tag t-yellow">${esc(d.loai)}</span><span class="lead" style="margin:0;font-size:.8em">${S.members.filter((x) => x.donVi === d.id).length} hội viên</span>${can("org.edit") ? `<button class="btn sm gray" data-add="${d.id}">+ Đơn vị con</button>` : ""}</span>${tree(d.id)}</li>`).join("")}</ul>` : ""; };
    m.innerHTML = `<h1>Cơ cấu tổ chức</h1><p class="lead">Cơ quan TW Hội · Văn phòng đại diện · Liên chi hội · Chi hội · Trung tâm CSSK · Đơn vị trực thuộc</p><div class="card org-tree">${tree("")}</div>`;
    $$("[data-add]", m).forEach((b) => b.onclick = () => modal(`<h2>Thêm đơn vị con</h2><p class="lead">Trực thuộc: ${esc(donViName(b.dataset.add))}</p><label class="f">Tên đơn vị</label><input class="inp" id="ten"><label class="f">Loại</label><select class="inp" id="loai">${["Liên chi hội", "Chi hội", "Trung tâm CSSK", "Văn phòng đại diện", "Ban chuyên môn", "Viện", "Đơn vị trực thuộc"].map((l) => `<option>${l}</option>`).join("")}</select><div class="row end" style="margin-top:16px"><button class="btn gray" data-close>Hủy</button><button class="btn" id="ok">💾 Lưu</button></div>`, (bg, close) => {
      $("#ok", bg).onclick = () => { const ten = $("#ten", bg).value.trim(); if (!ten) return; S.donVi.push({ id: uid("dv-"), ten, loai: $("#loai", bg).value, cha: b.dataset.add }); save(); log("Thêm đơn vị", ten); close(); render(); };
    }));
  }

  /* ================= Phân quyền ================= */
  function viewRoles(m) {
    const isAdmin = me().role === "quan_tri";
    m.innerHTML = `<div class="row"><div><h1>Phân quyền</h1><p class="lead">Ai được làm gì trên trang quản trị. Mỗi thao tác đều được ghi vào Nhật ký.</p></div><div class="sp"></div><button class="btn" id="add">➕ Thêm tài khoản</button></div>
      <div class="sec-title"><h2>Tài khoản</h2></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Người dùng</th><th>Vai trò</th><th>Đơn vị quản lý</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      ${S.users.map((u) => `<tr><td><b>${esc(u.ten)}</b><div class="lead" style="margin:0;font-size:.8em">${esc(u.chucvu)} ${u.sdt ? "· " + esc(u.sdt) : ""}</div></td><td><span class="tag" style="background:${SEED.roles[u.role].mau}1a;color:${SEED.roles[u.role].mau}">${esc(roleName(u.role))}</span></td><td>${esc(u.donvi)}</td><td>${u.active ? '<span class="tag t-ok">Đang dùng</span>' : '<span class="tag t-draft">Đã khóa</span>'}</td><td><button class="btn sm ghost" data-u="${u.id}">Sửa</button></td></tr>`).join("")}
      </tbody></table></div>
      <div class="sec-title"><h2>Bảng quyền theo vai trò</h2></div>
      <p class="lead">Tích ô để cho phép. ${isAdmin ? "" : "(Chỉ Quản trị hệ thống được sửa.)"}</p>
      <div class="tbl-wrap"><table class="tbl matrix"><thead><tr><th>Quyền</th>${Object.entries(SEED.roles).map(([k, r]) => `<th>${esc(r.ten)}</th>`).join("")}</tr></thead><tbody>
      ${SEED.permissions.map(([p, l]) => `<tr><td>${esc(l)}</td>${Object.keys(SEED.roles).map((r) => `<td><input type="checkbox" data-r="${r}" data-p="${p}" ${S.matrix[r].includes(p) ? "checked" : ""} ${!isAdmin || (r === "quan_tri" && p === "user.manage") ? "disabled" : ""} aria-label="${esc(l)} — ${esc(roleName(r))}"></td>`).join("")}</tr>`).join("")}
      </tbody></table></div>
      <div class="grid g3" style="margin-top:16px">${Object.values(SEED.roles).map((r) => `<div class="card"><b style="color:${r.mau}">${esc(r.ten)}</b><p class="lead" style="margin:4px 0 0;font-size:.85em">${esc(r.mota)}</p></div>`).join("")}</div>`;
    $$(".matrix input", m).forEach((c) => c.onchange = () => { const arr = S.matrix[c.dataset.r]; if (c.checked) arr.push(c.dataset.p); else S.matrix[c.dataset.r] = arr.filter((x) => x !== c.dataset.p); save(); log("Đổi quyền", `${roleName(c.dataset.r)}: ${c.checked ? "+" : "−"} ${c.dataset.p}`); toast("Đã lưu thay đổi quyền."); });
    const form = (u) => {
      const isNew = !u; u = u || { id: uid("u"), ten: "", chucvu: "", role: "bien_tap", donvi: "Cơ quan TW Hội", sdt: "", active: true };
      modal(`<h2>${isNew ? "Thêm tài khoản" : "Sửa tài khoản"}</h2><label class="f">Họ tên</label><input class="inp" id="ten" value="${esc(u.ten)}"><label class="f">Chức vụ</label><input class="inp" id="chucvu" value="${esc(u.chucvu)}"><label class="f">Số điện thoại <small>(dùng để đăng nhập bằng mã OTP)</small></label><input class="inp" id="sdt" value="${esc(u.sdt)}" inputmode="tel">
        <label class="f">Vai trò</label><select class="inp" id="role">${Object.entries(SEED.roles).map(([k, r]) => `<option value="${k}" ${k === u.role ? "selected" : ""}>${esc(r.ten)} — ${esc(r.mota)}</option>`).join("")}</select>
        <label class="f">Đơn vị quản lý <small>(Quản lý hội viên chỉ thấy hội viên của đơn vị này)</small></label><select class="inp" id="donvi">${S.donVi.map((d) => `<option ${d.ten === u.donvi ? "selected" : ""}>${esc(d.ten)}</option>`).join("")}</select>
        <label class="f"><input type="checkbox" id="active" ${u.active ? "checked" : ""} style="width:22px;height:22px;vertical-align:middle"> Cho phép đăng nhập</label>
        <div class="row end" style="margin-top:16px"><button class="btn gray" data-close>Hủy</button><button class="btn" id="ok">💾 Lưu</button></div>`, (bg, close) => {
        $("#ok", bg).onclick = () => { ["ten", "chucvu", "sdt", "role", "donvi"].forEach((k) => u[k] = $("#" + k, bg).value.trim()); u.active = $("#active", bg).checked; if (!u.ten) return toast("Xin nhập họ tên.");
          if (u.id === me().id && (u.role !== "quan_tri" || !u.active)) return toast("Không thể tự bỏ quyền quản trị của chính mình.");
          if (isNew) S.users.push(u); save(); log(isNew ? "Thêm tài khoản" : "Sửa tài khoản", `${u.ten} → ${roleName(u.role)}`); close(); render(); };
      });
    };
    $("#add", m).onclick = () => form(null);
    $$("[data-u]", m).forEach((b) => b.onclick = () => form(S.users.find((u) => u.id === b.dataset.u)));
  }

  /* ================= Nhật ký ================= */
  function viewLog(m) {
    m.innerHTML = `<h1>Nhật ký thao tác</h1><p class="lead">Ai làm gì, lúc nào — để minh bạch và dễ truy vết.</p>${S.log.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Thao tác</th><th>Chi tiết</th></tr></thead><tbody>${S.log.slice(0, 200).map((l) => `<tr><td style="white-space:nowrap">${fmtDate(l.t)}</td><td>${esc(l.user)}</td><td>${esc(l.action)}</td><td>${esc(l.detail)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="card"><p>Chưa có thao tác nào.</p></div>`}`;
  }

  /* ================= Cài đặt ================= */
  function viewSettings(m) {
    const setPicker = aiPicker();
    m.innerHTML = `<h1>Cài đặt</h1>
      <div class="card"><h2 style="margin-top:0">🔠 Cỡ chữ</h2><div class="row">${[["", "Vừa"], ["lon", "Lớn"], ["rat-lon", "Rất lớn"]].map(([k, l]) => `<button class="chip ${S.settings.size === k ? "on" : ""}" data-size="${k}">${l}</button>`).join("")}</div></div>
      ${can("settings") ? `<div class="card" style="margin-top:16px"><h2 style="margin-top:0">🤖 Kết nối trợ lý AI</h2>
        <p class="lead">Chọn trợ lý mặc định. Khóa API của Claude, ChatGPT, Gemini nằm trên máy chủ trung gian (xem <code>api/README.md</code>), không bao giờ nằm trên trình duyệt.</p>
        <label class="f">Trợ lý AI mặc định</label><div style="max-width:440px">${setPicker.html}</div>
        <div class="row" style="margin-top:10px">${Object.entries(PROVIDERS).map(([k, p]) => `<span class="tag ${!aiConnected() ? "t-draft" : S.settings.providers?.[k] ? "t-ok" : "t-rej"}"><span class="dot" style="background:${p.mau};width:10px;height:10px"></span>${p.ten}: ${!aiConnected() ? "chưa kết nối" : S.settings.providers?.[k] ? "sẵn sàng" : "chưa cài khóa"}</span>`).join("")}</div>
        <label class="f">Địa chỉ máy chủ AI</label><input class="inp" id="ep" value="${esc(S.settings.aiEndpoint)}" placeholder="https://vache-ai.<tài-khoản>.workers.dev">
        <label class="f">Mã truy cập trang quản trị</label><input class="inp" id="tk" type="password" value="${esc(S.settings.aiToken)}">
        <div class="row" style="margin-top:12px"><button class="btn" id="saveAI">💾 Lưu</button><button class="btn gray" id="testAI">🔌 Thử kết nối</button><span id="aiRes"></span></div></div>
        <div class="card" style="margin-top:16px"><h2 style="margin-top:0">🗂 Dữ liệu trình diễn từ vache.vn</h2>
        <div class="notice y">ℹ️ <div>Nạp dữ liệu hội viên thật từ hệ thống vache.vn <b>đã ẩn danh</b> (che số điện thoại, CCCD; đổi tên thật thành tên mẫu) để trình diễn ở quy mô thật. Dữ liệu thật đầy đủ lưu ở kho riêng tư, không nằm trên trang công khai.</div></div>
        <div class="row"><button class="btn" id="napVache">⬇ Nạp 4.442 hội viên + 597 tổ chức (ẩn danh)</button><span id="napRes" class="lead"></span></div></div>
        <div class="card" style="margin-top:16px"><h2 style="margin-top:0">💾 Sao lưu dữ liệu</h2><p class="lead">Bản trình diễn lưu dữ liệu trong trình duyệt này. Hãy tải bản sao lưu định kỳ.</p>
        <div class="row"><button class="btn gray" id="bk">⬇ Tải bản sao lưu</button><button class="btn gray" id="rs">⬆ Khôi phục từ bản sao lưu</button><button class="btn gray" id="reset" style="color:var(--danger)">↺ Đặt lại dữ liệu mẫu</button></div></div>` : ""}`;
    $$("[data-size]", m).forEach((b) => b.onclick = () => { S.settings.size = b.dataset.size; document.documentElement.dataset.size = S.settings.size; save(); render(); });
    if (!can("settings")) return;
    setPicker.mount(m);
    $("#saveAI", m).onclick = async () => { S.settings.aiEndpoint = $("#ep", m).value.trim(); S.settings.aiToken = $("#tk", m).value.trim(); save(); log("Đổi cài đặt AI"); await refreshProviders(); toast("Đã lưu."); render(); };
    $("#testAI", m).onclick = async () => { S.settings.aiEndpoint = $("#ep", m).value.trim(); S.settings.aiToken = $("#tk", m).value.trim(); save(); $("#aiRes", m).textContent = "⏳"; await refreshProviders(); try { const r = await ai("chinh_ta", "xin chao hoi vien ."); $("#aiRes", m).textContent = "✅ " + r.slice(0, 60); } catch (e) { $("#aiRes", m).textContent = "❌ " + e.message; } };
    $("#bk", m).onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...S, session: null }, null, 1)], { type: "application/json" })); a.download = "vache-quan-tri-saoluu-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); log("Tải bản sao lưu"); };
    $("#rs", m).onclick = () => { const i = document.createElement("input"); i.type = "file"; i.accept = ".json"; i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (!d.members || !d.users) throw 0; const sess = S.session; S = d; S.session = sess; save(); log("Khôi phục dữ liệu"); toast("Đã khôi phục."); render(); } catch (e) { toast("Tệp không hợp lệ."); } }; i.click(); };
    $("#reset", m).onclick = async () => { if (await confirmBox("Xóa toàn bộ dữ liệu trong trình duyệt và nạp lại dữ liệu mẫu?", "Đặt lại")) { const sess = S.session; S = freshState(); S.session = sess; save(); render(); } };
    $("#napVache", m).onclick = () => napDuLieuVache($("#napRes", m));
  }
  /* Nạp dữ liệu hội viên ẩn danh từ vache.vn vào trang quản trị (trình diễn quy mô thật). */
  async function napDuLieuVache(resEl) {
    const say = (t) => { if (resEl) resEl.textContent = t; };
    if (!(await confirmBox("Nạp 4.442 hội viên + 597 tổ chức (bản ẩn danh) từ vache.vn? Dữ liệu hội viên hiện có trong bản trình diễn sẽ được thay thế.", "Nạp dữ liệu"))) return;
    say("⏳ Đang tải…");
    try {
      const [pers, orgs] = await Promise.all([
        fetch("demo-data/hoi-vien-ca-nhan-an-danh.json").then((r) => r.json()),
        fetch("demo-data/hoi-vien-to-chuc-an-danh.json").then((r) => r.json())
      ]);
      const units = S.donVi.map((d) => d.id);
      const yr = (b) => { const m = String(b || "").match(/(\d{4})/); return m ? +m[1] : ""; };
      const mem = [];
      pers.forEach((r, i) => mem.push({
        id: r.code || "CN" + (i + 1), ten: r.name, chuThe: "ca-nhan",
        loai: r.member_type === "Danh dự" ? "danh-du" : "chinh-thuc", chucDanh: "",
        donVi: units[i % units.length], tinh: r.city || "", sdt: r.phone || "", email: r.email || "",
        namSinh: yr(r.birthday), ketNap: (r.admission_date || "").slice(0, 10),
        hoiPhi: r.fee === "Đã đóng phí" ? "da-dong" : "chua-dong",
        trangThai: r.status === "Chờ duyệt" ? "cho-duyet" : r.status === "Hủy" ? "tam-dung" : "hoat-dong"
      }));
      orgs.forEach((r, i) => mem.push({
        id: r.code || "TC" + (i + 1), ten: r.name, chuThe: "to-chuc", loai: "lien-ket", chucDanh: "",
        donVi: units[i % units.length], tinh: r.city || "", sdt: r.phone || "", email: r.email || "",
        namSinh: "", ketNap: (r.admission_date || "").slice(0, 10),
        hoiPhi: r.fee === "Đã đóng phí" ? "da-dong" : "chua-dong",
        trangThai: r.status === "Chờ duyệt" ? "cho-duyet" : r.status === "Hủy" ? "tam-dung" : "hoat-dong"
      }));
      S.members = mem; chonHV.clear();
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Dữ liệu lớn, trình duyệt không lưu được qua phiên — vẫn dùng được trong phiên này."); }
      log("Nạp dữ liệu ẩn danh từ vache.vn", mem.length + " hội viên");
      say("✅ Đã nạp " + mem.length + " hội viên.");
      toast("Đã nạp " + mem.length + " hội viên (ẩn danh). Mở mục Hội viên hoặc Báo cáo để xem.");
      setTimeout(() => { location.hash = "#/bao-cao"; }, 700);
    } catch (e) { say("❌ Không tải được dữ liệu demo."); toast("Lỗi: " + e.message); }
  }

  /* ================= Trợ lý hỏi đáp ================= */
  function openAssistant() {
    modal(`<h2>💬 Hỏi trợ lý</h2><p class="lead">Hỏi bằng lời nói hoặc gõ chữ. Ví dụ: “Làm sao đăng bài có ảnh?”</p>
      <div class="row">${["Làm sao đăng bài?", "Thêm ảnh thế nào?", "Kết nạp hội viên?", "Duyệt bài ra sao?"].map((x) => `<button class="chip" data-q="${x}">${x}</button>`).join("")}</div>
      <div class="row" style="flex-wrap:nowrap;margin-top:14px"><input class="inp" id="q" placeholder="Gõ câu hỏi…"><button class="btn gray mic-btn">🎤</button><button class="btn" id="ask">Hỏi</button></div>
      <div class="ai-out hidden" id="ans"></div><div class="row end" style="margin-top:14px"><button class="btn gray" data-close>Đóng</button></div>`, (bg) => {
      const ask = async (q) => { if (!q) return; const o = $("#ans", bg); o.classList.remove("hidden"); o.textContent = "⏳"; try { o.textContent = await ai("hoi_dap", q); } catch (e) { o.textContent = faq(q); } };
      $$("[data-q]", bg).forEach((b) => b.onclick = () => { $("#q", bg).value = b.dataset.q; ask(b.dataset.q); });
      $("#ask", bg).onclick = () => ask($("#q", bg).value.trim());
      $("#q", bg).onkeydown = (e) => { if (e.key === "Enter") ask(e.target.value.trim()); };
      $(".mic-btn", bg).onclick = (e) => dictate(e.currentTarget, (t) => { $("#q", bg).value = t; ask(t); });
    });
  }

  /* ================= Tiện ích tiền & biểu đồ ================= */
  const vnd = (n) => (Math.round(n || 0)).toLocaleString("vi-VN") + " đ"; // khoảng trắng không ngắt dòng
  const tuoi = (m) => (m.namSinh ? new Date().getFullYear() - Number(m.namSinh) : null);
  /* Hội phí phải đóng của một hội viên theo chính sách hiện hành (03). */
  function phaiThu(m) {
    const P = S.feePolicy;
    const base = Number(P.muc[m.loai]?.[m.chuThe] || 0);
    if (m.hoiPhi === "mien") return { base, pct: 100, due: 0, lyDo: "Được miễn (ghi trên hồ sơ)" };
    let best = { pct: 0, lyDo: "" };
    P.mienGiam.filter((r) => r.bat).forEach((r) => {
      const hit = r.kieu === "tuoi" ? (tuoi(m) ?? 0) >= Number(r.gia) : r.kieu === "loai" ? m.loai === r.gia : r.kieu === "chuc" ? m.chucDanh === r.gia : r.kieu === "chuThe" ? m.chuThe === r.gia : false;
      if (hit && Number(r.pct) > best.pct) best = { pct: Number(r.pct), lyDo: r.ten };
    });
    return { base, pct: best.pct, due: Math.round(base * (100 - best.pct) / 100), lyDo: best.lyDo };
  }
  /* Biểu đồ thanh ngang một chuỗi: thanh ≤ 22px, đầu bo 4px, số ở đầu thanh, rê chuột hiện chi tiết. */
  function hbars(rows, fmt = (v) => v) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return `<div class="hb">${rows.map((r) => `<div class="hb-row" tabindex="0" title="${esc(r.label)}: ${esc(fmt(r.value))}"><span class="hb-lb">${esc(r.label)}</span><span class="hb-track"><span class="hb-bar" style="width:${(r.value / max) * 100}%"></span><span class="hb-val">${esc(fmt(r.value))}</span></span></div>`).join("")}</div>`;
  }
  /* Biểu đồ thanh xếp chồng 2 phần: Đã thu / Còn phải thu (có chú giải). */
  function stackBars(rows) {
    const max = Math.max(1, ...rows.map((r) => r.a + r.b));
    return `<div class="legend"><span><i style="background:var(--series-1)"></i>Đã thu</span><span><i style="background:var(--series-2)"></i>Còn phải thu</span></div>
      <div class="hb">${rows.map((r) => `<div class="hb-row" tabindex="0" title="${esc(r.label)} — Đã thu: ${vnd(r.a)} · Còn phải thu: ${vnd(r.b)}"><span class="hb-lb">${esc(r.label)}</span><span class="hb-track"><span class="hb-bar" style="width:${(r.a / max) * 100}%"></span>${r.b ? `<span class="hb-bar s2" style="width:${(r.b / max) * 100}%"></span>` : ""}<span class="hb-val">${r.a + r.b ? Math.round((r.a / (r.a + r.b)) * 100) + "% đã thu" : "—"}</span></span></div>`).join("")}</div>`;
  }

  /* ================= 03 · Chính sách hội phí ================= */
  const KIEU_MG = { tuoi: "Tuổi từ … trở lên", loai: "Loại hội viên", chuc: "Chức danh", chuThe: "Cá nhân / Tổ chức" };
  function giaTriMG(r) {
    if (r.kieu === "tuoi") return "từ " + r.gia + " tuổi";
    if (r.kieu === "loai") return SEED.loaiHoiVien[r.gia] || r.gia;
    if (r.kieu === "chuc") return SEED.chucDanh[r.gia] || r.gia;
    return r.gia === "to-chuc" ? "Tổ chức" : "Cá nhân";
  }
  function viewFees(m) {
    const P = S.feePolicy, edit = can("fee.policy");
    const scope = scopeIds(); const mem = S.members.filter((x) => (!scope || scope.has(x.donVi)) && x.trangThai === "hoat-dong");
    const tong = mem.reduce((s, x) => s + phaiThu(x).due, 0);
    const daThu = mem.filter((x) => x.hoiPhi === "da-dong").reduce((s, x) => s + phaiThu(x).due, 0);
    const inp = (id, v, w = 170) => edit ? `<input class="inp money" id="${id}" value="${Number(v).toLocaleString("vi-VN")}" inputmode="numeric" style="max-width:${w}px">` : `<b>${vnd(v)}</b>`;
    m.innerHTML = `<div class="row"><div><h1>Hội phí</h1><p class="lead">Mức hội phí, miễn giảm và phí thành lập đơn vị. ${edit ? "Sửa xong bấm <b>Lưu chính sách</b>." : "Chỉ Quản trị hệ thống được sửa chính sách."}</p></div><div class="sp"></div>${edit ? `<button class="btn" id="saveP">💾 Lưu chính sách</button>` : ""}</div>
      <div class="notice y">ℹ️ <div>Các mức phí dưới đây là <b>số mẫu</b> để trình diễn. Ban Thường vụ Hội quyết định mức chính thức.</div></div>
      <div class="grid g3">${stat("🧾", "Phải thu năm " + P.nam, vnd(tong))}${stat("✅", "Đã thu", vnd(daThu))}${stat("⏳", "Còn phải thu", vnd(tong - daThu))}</div>

      <div class="sec-title"><h2>Mức hội phí năm <span id="namLb">${P.nam}</span></h2></div>
      <div class="card"><div class="row" style="margin-bottom:10px"><label class="f" style="margin:0">Năm áp dụng</label>${edit ? `<input class="inp" id="nam" value="${P.nam}" inputmode="numeric" style="max-width:120px">` : `<b>${P.nam}</b>`}<label class="f" style="margin:0 0 0 12px">Hạn đóng</label>${edit ? `<input class="inp" type="date" id="han" value="${P.hanDong}" style="max-width:200px">` : `<b>${new Date(P.hanDong).toLocaleDateString("vi-VN")}</b>`}</div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Loại hội viên</th><th>👤 Cá nhân (đồng/năm)</th><th>🏢 Tổ chức (đồng/năm)</th></tr></thead><tbody>
        ${Object.entries(SEED.loaiHoiVien).map(([k, l]) => `<tr><td><b>${esc(l)}</b></td><td>${inp(`m-${k}-ca-nhan`, P.muc[k]["ca-nhan"])}</td><td>${inp(`m-${k}-to-chuc`, P.muc[k]["to-chuc"])}</td></tr>`).join("")}
        </tbody></table></div></div>

      <div class="sec-title"><h2>Miễn, giảm hội phí</h2></div>
      <p class="lead">Nếu một hội viên thuộc nhiều diện, hệ thống áp dụng mức giảm <b>cao nhất</b>.</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Áp dụng</th><th>Tên diện</th><th>Điều kiện</th><th>Mức giảm</th><th>Số hội viên thuộc diện</th>${edit ? "<th></th>" : ""}</tr></thead><tbody>
      ${P.mienGiam.map((r, i) => `<tr><td><input type="checkbox" class="big-check" data-bat="${i}" ${r.bat ? "checked" : ""} ${edit ? "" : "disabled"} aria-label="Áp dụng ${esc(r.ten)}"></td><td><b>${esc(r.ten)}</b></td><td>${esc(KIEU_MG[r.kieu])}: ${esc(giaTriMG(r))}</td><td>${edit ? `<input class="inp" data-pct="${i}" value="${r.pct}" inputmode="numeric" style="max-width:90px;display:inline-block"> %` : `<b>${r.pct}%</b>`}</td><td>${mem.filter((x) => phaiThu(x).lyDo === r.ten).length}</td>${edit ? `<td><button class="btn sm gray" data-delmg="${i}">Bỏ</button></td>` : ""}</tr>`).join("")}
      </tbody></table></div>
      ${edit ? `<button class="btn ghost" id="addMG" style="margin-top:12px">➕ Thêm diện miễn giảm</button>` : ""}

      <div class="sec-title"><h2>Phí thành lập đơn vị</h2></div>
      <div class="tbl-wrap"><table class="tbl"><tbody>${P.phiThanhLap.map((f, i) => `<tr><td><b>${esc(f.ten)}</b></td><td>${inp("tl-" + i, f.tien, 220)}</td></tr>`).join("")}</tbody></table></div>

      <div class="sec-title"><h2>Hội phí từng hội viên theo chính sách</h2></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Hội viên</th><th>Loại</th><th>Mức gốc</th><th>Giảm</th><th>Phải đóng</th><th>Tình trạng</th></tr></thead><tbody>
      ${mem.map((x) => { const f = phaiThu(x); return `<tr><td><b>${esc(x.ten)}</b><div class="lead" style="margin:0;font-size:.8em">${esc(x.id)} · ${esc(donViName(x.donVi))}</div></td><td>${esc(SEED.loaiHoiVien[x.loai])}</td><td>${vnd(f.base)}</td><td>${f.pct ? `${f.pct}%<div class="lead" style="margin:0;font-size:.78em">${esc(f.lyDo)}</div>` : "—"}</td><td><b>${vnd(f.due)}</b></td><td><span class="tag ${HP[x.hoiPhi][1]}">${HP[x.hoiPhi][0]}</span></td></tr>`; }).join("")}
      </tbody></table></div>`;
    if (!edit) return;
    const num = (v) => Number(String(v).replace(/[^\d]/g, "")) || 0;
    $$(".money", m).forEach((i) => i.addEventListener("blur", () => { i.value = num(i.value).toLocaleString("vi-VN"); }));
    $$("[data-bat]", m).forEach((c) => c.onchange = () => { P.mienGiam[+c.dataset.bat].bat = c.checked; });
    $$("[data-delmg]", m).forEach((b) => b.onclick = async () => { const r = P.mienGiam[+b.dataset.delmg]; if (await confirmBox(`Bỏ diện miễn giảm “${r.ten}”?`, "Bỏ")) { P.mienGiam.splice(+b.dataset.delmg, 1); save(); log("Bỏ diện miễn giảm", r.ten); render(); } });
    $("#saveP", m).onclick = async () => {
      if (!(await confirmBox("Lưu chính sách hội phí? Số phải thu của mọi hội viên sẽ tính lại theo chính sách mới.", "Lưu"))) return;
      P.nam = num($("#nam", m).value) || P.nam; P.hanDong = $("#han", m).value || P.hanDong;
      Object.keys(SEED.loaiHoiVien).forEach((k) => ["ca-nhan", "to-chuc"].forEach((c) => { P.muc[k][c] = num($(`#m-${k}-${c}`, m).value); }));
      $$("[data-pct]", m).forEach((i) => { P.mienGiam[+i.dataset.pct].pct = Math.min(100, num(i.value)); });
      P.phiThanhLap.forEach((f, i) => { f.tien = num($("#tl-" + i, m).value); });
      save(); log("Sửa chính sách hội phí", "Năm " + P.nam); toast("Đã lưu chính sách hội phí."); render();
    };
    $("#addMG", m).onclick = () => modal(`<h2>➕ Thêm diện miễn giảm</h2>
      <label class="f">Tên diện</label><input class="inp" id="ten" placeholder="Ví dụ: Hội viên có hoàn cảnh khó khăn">
      <label class="f">Điều kiện theo</label><select class="inp" id="kieu">${Object.entries(KIEU_MG).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select>
      <div id="giaBox"></div>
      <label class="f">Mức giảm (%)</label><input class="inp" id="pct" value="50" inputmode="numeric" style="max-width:140px">
      <div class="row end" style="margin-top:16px"><button class="btn gray" data-close>Hủy</button><button class="btn" id="ok">💾 Thêm</button></div>`, (bg, close) => {
      const opts = { loai: SEED.loaiHoiVien, chuc: Object.fromEntries(Object.entries(SEED.chucDanh).filter(([k]) => k)), chuThe: { "ca-nhan": "Cá nhân", "to-chuc": "Tổ chức" } };
      const draw = () => { const k = $("#kieu", bg).value; $("#giaBox", bg).innerHTML = k === "tuoi" ? `<label class="f">Từ bao nhiêu tuổi</label><input class="inp" id="gia" value="80" inputmode="numeric" style="max-width:140px">` : `<label class="f">Chọn</label><select class="inp" id="gia">${Object.entries(opts[k]).map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("")}</select>`; };
      $("#kieu", bg).onchange = draw; draw();
      $("#ok", bg).onclick = () => { const ten = $("#ten", bg).value.trim(); if (!ten) return toast("Xin nhập tên diện."); P.mienGiam.push({ id: uid("mg"), ten, kieu: $("#kieu", bg).value, gia: $("#gia", bg).value, pct: Math.min(100, Number($("#pct", bg).value) || 0), bat: true }); save(); log("Thêm diện miễn giảm", ten); close(); render(); };
    });
  }

  /* ================= 05 · Liên lạc & nhắc phí ================= */
  const MAU_TIN = {
    "hoi-phi": { ten: "Nhắc hội phí", nhom: "chua-dong", noiDung: "Kính gửi {ten},\nHội Giáo dục Chăm sóc Sức khỏe Cộng đồng Việt Nam trân trọng cảm ơn Quý hội viên đã luôn đồng hành cùng Hội.\nVăn phòng TW Hội xin kính nhắc: hội phí năm {nam} của Quý hội viên là {sotien}, hạn đóng trước ngày {han}.\nQuý hội viên có thể đóng tại Chi hội hoặc chuyển khoản theo hướng dẫn tại suckhoecongdong.net.vn. Nếu đã đóng, xin Quý hội viên bỏ qua tin này.\nMọi thắc mắc xin liên hệ Văn phòng TW Hội: 0868 871 676.\nTrân trọng!" },
    "moi-hop": { ten: "Mời họp", nhom: "tat-ca", noiDung: "Kính gửi {ten}, Hội trân trọng kính mời Quý hội viên tham dự cuộc họp vào lúc … giờ, ngày …, tại … Rất mong được đón tiếp." },
    "thong-bao": { ten: "Thông báo chung", nhom: "tat-ca", noiDung: "Kính gửi {ten}, Văn phòng TW Hội xin thông báo: …" },
    "chuc-mung": { ten: "Chúc mừng ngày lễ", nhom: "tat-ca", noiDung: "Kính gửi {ten}, nhân dịp …, Hội GDCSSKCĐ Việt Nam kính chúc Quý hội viên và gia đình dồi dào sức khỏe, an khang, hạnh phúc." }
  };
  const KENH = { zalo: "💬 Zalo", sms: "📱 Tin nhắn SMS", email: "✉️ Email" };
  function fillTin(t, x) {
    const f = phaiThu(x);
    return t.replace(/\{ten\}/g, x.ten).replace(/\{sotien\}/g, vnd(f.due)).replace(/\{nam\}/g, S.feePolicy.nam).replace(/\{han\}/g, new Date(S.feePolicy.hanDong).toLocaleDateString("vi-VN"));
  }
  function viewContact(m, q) {
    const scope = scopeIds();
    const base = S.members.filter((x) => (!scope || scope.has(x.donVi)) && x.trangThai !== "tam-dung");
    const st = { mau: MAU_TIN[q.get("mau")] ? q.get("mau") : "hoi-phi", nhom: "", kenh: new Set(["zalo"]) };
    st.nhom = MAU_TIN[st.mau].nhom;
    const NHOM = { "chua-dong": "Hội viên chưa đóng hội phí", "tat-ca": "Tất cả hội viên", ...Object.fromEntries(Object.entries(SEED.loaiHoiVien).map(([k, l]) => ["loai:" + k, l])), ...Object.fromEntries(S.donVi.filter((d) => !scope || scope.has(d.id)).map((d) => ["dv:" + d.id, "Đơn vị: " + d.ten])) };
    const nguoiNhan = () => base.filter((x) => st.nhom === "tat-ca" ? true : st.nhom === "chua-dong" ? x.hoiPhi === "chua-dong" && x.trangThai === "hoat-dong" : st.nhom.startsWith("loai:") ? x.loai === st.nhom.slice(5) : x.donVi === st.nhom.slice(3));
    m.innerHTML = `<h1>Liên lạc & nhắc phí</h1><p class="lead">Gửi tin cho nhiều hội viên cùng lúc. Mỗi người nhận tin có tên và số tiền của riêng mình.</p>
      <div class="notice i">ℹ️ <div><b>Bản trình diễn:</b> tin được ghi vào lịch sử, <b>chưa gửi thật</b>. Bản chính thức gửi qua Zalo OA / tin nhắn / email.</div></div>
      <div class="grid g2" style="align-items:start">
        <div class="card">
          <h2 style="margin-top:0">① Gửi cho ai?</h2>
          <select class="inp" id="nhom">${Object.entries(NHOM).map(([k, l]) => `<option value="${k}" ${k === st.nhom ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
          <p id="dem" class="lead" style="margin:8px 0 0"></p>
          <h2>② Gửi qua đâu?</h2>
          <div class="row">${Object.entries(KENH).map(([k, l]) => `<button class="chip ${st.kenh.has(k) ? "on" : ""}" data-kenh="${k}" aria-pressed="${st.kenh.has(k)}">${l}</button>`).join("")}</div>
          <h2>③ Nội dung</h2>
          <div class="row">${Object.entries(MAU_TIN).map(([k, t]) => `<button class="chip ${k === st.mau ? "on" : ""}" data-mau="${k}">${t.ten}</button>`).join("")}</div>
          <textarea class="inp" id="nd" style="min-height:170px;margin-top:10px">${esc(MAU_TIN[st.mau].noiDung)}</textarea>
          <p class="lead" style="font-size:.8em;margin:6px 0">Chỗ tự điền: <code>{ten}</code> tên hội viên · <code>{sotien}</code> hội phí phải đóng · <code>{nam}</code> năm · <code>{han}</code> hạn đóng</p>
          <div class="row"><button class="btn gray sm mic-btn">🎤 Nói nội dung</button><button class="btn yellow sm" id="aiTin">🤖 Nhờ AI viết lại lễ phép</button></div>
          <div class="row end" style="margin-top:16px"><button class="btn gray" id="copy">📋 Chép để gửi tay</button><button class="btn" id="send">📤 Gửi tin</button></div>
        </div>
        <div class="card"><h2 style="margin-top:0">Xem trước</h2><div id="prev"></div></div>
      </div>
      <div class="sec-title"><h2>Lịch sử gửi tin</h2></div>
      ${S.messages.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Thời gian</th><th>Người gửi</th><th>Nội dung</th><th>Gửi cho</th><th>Kênh</th><th>Số người</th></tr></thead><tbody>${S.messages.slice(0, 50).map((x) => `<tr><td style="white-space:nowrap">${fmtDate(x.t)}</td><td>${esc(x.by)}</td><td><b>${esc(x.mau)}</b><div class="lead" style="margin:0;font-size:.8em">${esc(x.noiDung.slice(0, 90))}…</div></td><td>${esc(x.nhom)}</td><td>${x.kenh.map((k) => KENH[k]).join(", ")}</td><td>${x.n}</td></tr>`).join("")}</tbody></table></div>` : `<div class="card"><p>Chưa gửi tin nào.</p></div>`}`;
    const draw = () => {
      const list = nguoiNhan(); const nd = $("#nd", m).value;
      const thieu = list.filter((x) => !x.sdt && !x.email).length;
      $("#dem", m).innerHTML = `<b>${list.length}</b> người nhận${thieu ? ` · <span style="color:var(--warn)">${thieu} người chưa có số điện thoại/email</span>` : ""}`;
      $("#prev", m).innerHTML = list.length ? list.slice(0, 3).map((x) => `<div class="msg-bubble"><b>${esc(x.ten)}</b>${x.sdt ? " · " + esc(x.sdt) : ""}<p>${esc(fillTin(nd, x))}</p></div>`).join("") + (list.length > 3 ? `<p class="lead">… và ${list.length - 3} người khác.</p>` : "") : "<p>Không có ai trong nhóm này.</p>";
    };
    $("#nhom", m).onchange = (e) => { st.nhom = e.target.value; draw(); };
    $("#nd", m).oninput = draw;
    $$("[data-kenh]", m).forEach((b) => b.onclick = () => { const k = b.dataset.kenh; st.kenh.has(k) ? st.kenh.delete(k) : st.kenh.add(k); b.classList.toggle("on", st.kenh.has(k)); b.setAttribute("aria-pressed", st.kenh.has(k)); });
    $$("[data-mau]", m).forEach((b) => b.onclick = () => { st.mau = b.dataset.mau; $$("[data-mau]", m).forEach((x) => x.classList.toggle("on", x === b)); $("#nd", m).value = MAU_TIN[st.mau].noiDung; st.nhom = MAU_TIN[st.mau].nhom; $("#nhom", m).value = st.nhom; draw(); });
    $(".mic-btn", m).onclick = (e) => dictate(e.currentTarget, (t) => { const el = $("#nd", m); el.value = (el.value ? el.value + " " : "") + t; draw(); });
    $("#aiTin", m).onclick = async (e) => { const b = e.currentTarget, old = b.textContent; b.textContent = "⏳ Đang viết…"; try { const r = await ai("soan_tin", $("#nd", m).value); $("#nd", m).value = r.replace(/\n\n— \(Chế độ thử[\s\S]*$/, ""); draw(); if (!aiConnected()) toast("Chế độ thử: AI thật sẽ viết lại khi kết nối máy chủ."); } catch (er) { toast("❌ " + er.message); } b.textContent = old; };
    $("#copy", m).onclick = () => { const list = nguoiNhan(); const txt = list.map((x) => `${x.ten}${x.sdt ? " (" + x.sdt + ")" : ""}:\n${fillTin($("#nd", m).value, x)}`).join("\n\n"); navigator.clipboard?.writeText(txt); toast(`Đã chép ${list.length} tin. Dán vào Zalo để gửi.`); };
    $("#send", m).onclick = async () => {
      const list = nguoiNhan(); const nd = $("#nd", m).value.trim();
      if (!list.length) return toast("Nhóm này chưa có người nhận.");
      if (!st.kenh.size) return toast("Xin chọn ít nhất một kênh gửi.");
      if (!nd) return toast("Xin nhập nội dung.");
      if (!(await confirmBox(`Gửi tin “${MAU_TIN[st.mau].ten}” cho ${list.length} người qua ${[...st.kenh].map((k) => KENH[k].slice(3)).join(", ")}?`, "Gửi tin"))) return;
      S.messages.unshift({ t: Date.now(), by: me().ten, mau: MAU_TIN[st.mau].ten, nhom: NHOM[st.nhom], kenh: [...st.kenh], noiDung: nd, n: list.length, nguoiNhan: list.map((x) => x.id) });
      S.messages = S.messages.slice(0, 200);
      list.forEach((x) => { x.lienLac = (x.lienLac || []).concat({ t: Date.now(), mau: MAU_TIN[st.mau].ten }).slice(-20); });
      save(); log("Gửi tin hội viên", `${MAU_TIN[st.mau].ten} → ${list.length} người`);
      toast(`Đã ghi nhận gửi ${list.length} tin (bản trình diễn — chưa gửi thật).`); render();
    };
    draw();
  }

  /* ================= 07 · Báo cáo & thống kê ================= */
  function viewReports(m) {
    const scope = scopeIds();
    const dvs = S.donVi.filter((d) => !scope || scope.has(d.id));
    const year = new Date().getFullYear();
    const rs = { dv: "" };
    m.innerHTML = `<div class="row no-print"><div><h1>Báo cáo & thống kê</h1><p class="lead">Số liệu hội viên và hội phí, lọc theo đơn vị. Rê chuột hoặc chạm vào thanh để xem số chi tiết.</p></div><div class="sp"></div><button class="btn gray" id="csv">⬇ Xuất Excel</button><button class="btn" id="print">🖨 In báo cáo</button></div>
      <div class="filters no-print"><select class="inp" id="dv" style="max-width:360px" aria-label="Đơn vị"><option value="">Toàn Hội${scope ? " (trong phạm vi được giao)" : ""}</option>${dvs.map((d) => `<option value="${d.id}">${esc(d.ten)}</option>`).join("")}</select></div>
      <div id="rp"></div>`;
    const descOf = (root) => { const ids = new Set([root]); let g = true; while (g) { g = false; S.donVi.forEach((d) => { if (ids.has(d.cha) && !ids.has(d.id)) { ids.add(d.id); g = true; } }); } return ids; };
    const inScope = (id) => (!scope || scope.has(id)) && (!rs.dv || descOf(rs.dv).has(id));
    const inDv = (x) => inScope(x.donVi);
    const rowsDv = () => dvs.filter((d) => inScope(d.id)).map((d) => {
      const mm = S.members.filter((x) => x.donVi === d.id && x.trangThai === "hoat-dong");
      const due = mm.reduce((s, x) => s + phaiThu(x).due, 0), paid = mm.filter((x) => x.hoiPhi === "da-dong").reduce((s, x) => s + phaiThu(x).due, 0);
      return { d, n: mm.length, ct: mm.filter((x) => x.loai === "chinh-thuc").length, dd: mm.filter((x) => x.loai === "danh-du").length, lk: mm.filter((x) => x.loai === "lien-ket").length, due, paid };
    });
    const draw = () => {
      const mem = S.members.filter(inDv), act = mem.filter((x) => x.trangThai === "hoat-dong");
      const due = act.reduce((s, x) => s + phaiThu(x).due, 0), paid = act.filter((x) => x.hoiPhi === "da-dong").reduce((s, x) => s + phaiThu(x).due, 0);
      const nCanDong = act.filter((x) => phaiThu(x).due > 0).length, nDaDong = act.filter((x) => x.hoiPhi === "da-dong" && phaiThu(x).due > 0).length;
      const years = {}; mem.forEach((x) => { const y = (x.ketNap || "").slice(0, 4); if (y) years[y] = (years[y] || 0) + 1; });
      const rd = rowsDv();
      $("#rp", m).innerHTML = `<h2 class="print-only">Báo cáo hội viên & hội phí — ${esc(rs.dv ? donViName(rs.dv) : "Toàn Hội")} — ${new Date().toLocaleDateString("vi-VN")}</h2>
        <div class="grid g3">
          ${stat("👥", "Hội viên đang hoạt động", act.length)}
          ${stat("🆕", "Kết nạp năm " + year, mem.filter((x) => (x.ketNap || "").startsWith(String(year))).length)}
          ${stat("⏳", "Hồ sơ chờ duyệt", mem.filter((x) => x.trangThai === "cho-duyet").length)}
          ${stat("📈", "Tỷ lệ đã đóng hội phí", nCanDong ? Math.round((nDaDong / nCanDong) * 100) + "%" : "—")}
          ${stat("✅", "Hội phí đã thu", vnd(paid))}
          ${stat("🧾", "Hội phí còn phải thu", vnd(due - paid))}
        </div>
        <div class="grid g2" style="margin-top:16px">
          <div class="card"><h3 class="ch-t">Hội viên theo loại</h3><p class="ch-s">Đang hoạt động · đơn vị: người</p>${hbars(Object.entries(SEED.loaiHoiVien).map(([k, l]) => ({ label: l, value: act.filter((x) => x.loai === k).length })))}</div>
          <div class="card"><h3 class="ch-t">Kết nạp theo năm</h3><p class="ch-s">Số hội viên kết nạp mỗi năm · đơn vị: người</p>${hbars(Object.keys(years).sort().map((y) => ({ label: "Năm " + y, value: years[y] })))}</div>
          <div class="card"><h3 class="ch-t">Hội viên theo đơn vị</h3><p class="ch-s">Đang hoạt động · đơn vị: người</p>${hbars(rd.filter((r) => r.n).sort((a, b) => b.n - a.n).map((r) => ({ label: r.d.ten, value: r.n })))}</div>
          <div class="card"><h3 class="ch-t">Thu hội phí theo đơn vị</h3><p class="ch-s">Năm ${S.feePolicy.nam} · theo chính sách hội phí hiện hành</p>${stackBars(rd.filter((r) => r.due).map((r) => ({ label: r.d.ten, a: r.paid, b: r.due - r.paid })))}</div>
        </div>
        <div class="sec-title"><h2>Bảng số liệu theo đơn vị</h2></div>
        <div class="tbl-wrap"><table class="tbl" id="rpTbl"><thead><tr><th>Đơn vị</th><th>Loại</th><th>Hội viên</th><th>Chính thức</th><th>Danh dự</th><th>Liên kết</th><th>Phải thu</th><th>Đã thu</th><th>Còn lại</th></tr></thead><tbody>
          ${rd.map((r) => `<tr><td><b>${esc(r.d.ten)}</b></td><td>${esc(r.d.loai)}</td><td>${r.n}</td><td>${r.ct}</td><td>${r.dd}</td><td>${r.lk}</td><td>${vnd(r.due)}</td><td>${vnd(r.paid)}</td><td>${vnd(r.due - r.paid)}</td></tr>`).join("")}
          <tr class="tot"><td><b>Tổng cộng</b></td><td></td><td><b>${rd.reduce((s, r) => s + r.n, 0)}</b></td><td>${rd.reduce((s, r) => s + r.ct, 0)}</td><td>${rd.reduce((s, r) => s + r.dd, 0)}</td><td>${rd.reduce((s, r) => s + r.lk, 0)}</td><td><b>${vnd(rd.reduce((s, r) => s + r.due, 0))}</b></td><td><b>${vnd(rd.reduce((s, r) => s + r.paid, 0))}</b></td><td><b>${vnd(rd.reduce((s, r) => s + r.due - r.paid, 0))}</b></td></tr>
        </tbody></table></div>`;
      return rd;
    };
    $("#dv", m).onchange = (e) => { rs.dv = e.target.value; draw(); };
    $("#print", m).onclick = () => { log("In báo cáo", rs.dv ? donViName(rs.dv) : "Toàn Hội"); window.print(); };
    $("#csv", m).onclick = () => {
      const rd = rowsDv(); const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const lines = [["Đơn vị", "Loại", "Hội viên", "Chính thức", "Danh dự", "Liên kết", "Phải thu", "Đã thu", "Còn lại"].map(q).join(","), ...rd.map((r) => [r.d.ten, r.d.loai, r.n, r.ct, r.dd, r.lk, r.due, r.paid, r.due - r.paid].map(q).join(","))];
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" })); a.download = "bao-cao-vache-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click(); log("Xuất báo cáo", rd.length + " đơn vị");
    };
    draw();
  }


  /* ================= Nhắc hội phí ngay trên danh sách hội viên ================= */
  const telDigits = (s) => String(s || "").replace(/\D/g, "");
  const mauNhacPhi = () => S.settings.mauNhacPhi || MAU_TIN["hoi-phi"].noiDung;
  const tinNhacPhi = (x) => fillTin(mauNhacPhi(), x);
  const daNhac = (x) => (x.lienLac || []).filter((l) => l.mau === "Nhắc hội phí").slice(-1)[0];
  function ghiNhanNhac(list, kenh, tuDong) {
    list.forEach((x) => { x.lienLac = (x.lienLac || []).concat({ t: Date.now(), mau: "Nhắc hội phí", kenh }).slice(-20); });
    if (tuDong) S.messages.unshift({ t: Date.now(), by: me().ten, mau: "Nhắc hội phí", nhom: "Chọn trên danh sách hội viên", kenh: tuDong, noiDung: mauNhacPhi(), n: list.length, nguoiNhan: list.map((x) => x.id) });
    save(); log("Nhắc hội phí", `${list.length} người · ${Array.isArray(kenh) ? kenh.join(", ") : kenh}`);
  }
  /* Ba nút liên lạc cho một hội viên: mở Zalo / tin nhắn / email trên chính máy của người dùng. */
  function nutNhac(x) {
    const t = telDigits(x.sdt), body = encodeURIComponent(tinNhacPhi(x));
    const sub = encodeURIComponent("Nhắc hội phí năm " + S.feePolicy.nam + " — Hội GDCSSKCĐ Việt Nam");
    const last = daNhac(x);
    const a = (ok, cls, href, label, kenh, why) => ok
      ? `<a class="cbtn ${cls}" href="${href}" ${cls === "zalo" ? 'target="_blank" rel="noopener"' : ""} data-nhac="${esc(x.id)}" data-kenh="${kenh}" title="${label} cho ${esc(x.ten)}">${label}</a>`
      : `<span class="cbtn off" title="${why}">${label}</span>`;
    return `<div class="cbtns">${a(t, "zalo", "https://zalo.me/" + t, "💬 Zalo", "Zalo", "Chưa có số điện thoại")}${a(t, "sms", "sms:" + t + "?&body=" + body, "📱 Tin nhắn", "Tin nhắn", "Chưa có số điện thoại")}${a(x.email, "mail", "mailto:" + encodeURIComponent(x.email || "") + "?subject=" + sub + "&body=" + body, "✉️ Email", "Email", "Chưa có email")}</div>${last ? `<div class="nhac-ok">✔ Đã nhắc ${new Date(last.t).toLocaleDateString("vi-VN")}</div>` : ""}`;
  }
  function ganNutNhac(root) {
    $$("[data-nhac]", root).forEach((b) => b.addEventListener("click", () => {
      const x = S.members.find((y) => y.id === b.dataset.nhac); if (!x) return;
      if (b.dataset.kenh === "Zalo") { navigator.clipboard?.writeText(tinNhacPhi(x)); toast("Đã chép sẵn tin nhắn. Khi Zalo mở ra: bấm giữ ô chat → Dán → Gửi."); }
      ghiNhanNhac([x], b.dataset.kenh);
      setTimeout(render, 400);
    }));
  }
  /* Hộp gửi nhắc phí cho nhiều hội viên đã tick. */
  function nhacHangLoat(chon) {
    const list = chon.filter((x) => x.hoiPhi === "chua-dong");
    const boQua = chon.length - list.length;
    const kenh = new Set(["Zalo", "Tin nhắn"]);
    modal(`<h2>🔔 Nhắc đóng hội phí — ${list.length} hội viên</h2>
      ${boQua ? `<div class="notice y">ℹ️ <div>Bỏ qua <b>${boQua}</b> người đã đóng hoặc được miễn hội phí.</div></div>` : ""}
      <label class="f" for="mau">Tin nhắn soạn sẵn <small>— có thể sửa; {ten}, {sotien}, {nam}, {han} tự điền cho từng người</small></label>
      <textarea class="inp" id="mau" style="min-height:150px">${esc(mauNhacPhi())}</textarea>
      <div class="row" style="margin-top:8px"><button class="btn gray sm" id="luuMau">💾 Lưu làm tin mặc định</button><button class="btn gray sm" id="mauGoc">↺ Dùng lại tin gốc</button></div>
      <h3 style="margin:18px 0 8px">Cách 1 · Hệ thống tự gửi cho tất cả</h3>
      <div class="row">${["Zalo", "Tin nhắn", "Email"].map((k) => `<button class="chip ${kenh.has(k) ? "on" : ""}" data-k="${k}" aria-pressed="${kenh.has(k)}">${{ Zalo: "💬 Zalo", "Tin nhắn": "📱 Tin nhắn", Email: "✉️ Email" }[k]}</button>`).join("")}</div>
      <button class="btn block" id="guiTuDong" style="margin-top:10px">📤 Gửi tự động cho ${list.length} người</button>
      <p class="lead" style="font-size:.8em;margin:6px 0 0">Bản trình diễn: ghi nhận vào lịch sử, chưa gửi thật. Bản chính thức gửi qua Zalo OA, tổng đài tin nhắn và email của Hội.</p>
      <h3 style="margin:18px 0 8px">Cách 2 · Tự gửi từng người bằng điện thoại của mình</h3>
      <div id="ds"></div>
      <div class="row end" style="margin-top:14px"><button class="btn gray" id="chepHet">📋 Chép tất cả tin</button><button class="btn gray" data-close>Đóng</button></div>`, (bg, close) => {
      const ve = () => { $("#ds", bg).innerHTML = list.map((x) => `<div class="card nhac-row"><div class="row" style="align-items:flex-start"><div style="flex:1;min-width:200px"><b>${esc(x.ten)}</b> <span class="lead" style="font-size:.85em">${esc(x.sdt || "chưa có SĐT")} · ${vnd(phaiThu(x).due)}</span><p class="nhac-tin">${esc(tinNhacPhi(x))}</p></div>${nutNhac(x)}</div></div>`).join("") || "<p>Không có ai cần nhắc.</p>"; ganNutNhac(bg); };
      $("#mau", bg).addEventListener("input", () => { S.settings.mauNhacPhi = $("#mau", bg).value; ve(); });
      $("#luuMau", bg).onclick = () => { S.settings.mauNhacPhi = $("#mau", bg).value; save(); log("Sửa tin nhắc hội phí mặc định"); toast("Đã lưu tin mặc định."); };
      $("#mauGoc", bg).onclick = () => { delete S.settings.mauNhacPhi; save(); $("#mau", bg).value = mauNhacPhi(); ve(); };
      $$("[data-k]", bg).forEach((b) => b.onclick = () => { const k = b.dataset.k; kenh.has(k) ? kenh.delete(k) : kenh.add(k); b.classList.toggle("on", kenh.has(k)); b.setAttribute("aria-pressed", kenh.has(k)); });
      $("#guiTuDong", bg).onclick = async () => {
        if (!list.length) return toast("Không có ai cần nhắc.");
        if (!kenh.size) return toast("Xin chọn ít nhất một kênh.");
        if (!(await confirmBox(`Gửi tin nhắc hội phí cho ${list.length} hội viên qua ${[...kenh].join(", ")}?`, "Gửi"))) return;
        ghiNhanNhac(list, [...kenh], [...kenh].map((k) => ({ Zalo: "zalo", "Tin nhắn": "sms", Email: "email" }[k])));
        close(); chonHV.clear(); toast(`Đã ghi nhận nhắc phí ${list.length} người (bản trình diễn — chưa gửi thật).`); render();
      };
      $("#chepHet", bg).onclick = () => { navigator.clipboard?.writeText(list.map((x) => `${x.ten}${x.sdt ? " (" + x.sdt + ")" : ""}:\n${tinNhacPhi(x)}`).join("\n\n")); toast(`Đã chép ${list.length} tin.`); };
      ve();
    });
  }
  const chonHV = new Set();
  /* ================= Điều hướng ================= */
  const ROUTES = { "tong-quan": [viewHome], "bai-viet": [viewPosts, "post.create"], soan: [viewEditor, "post.create"], duyet: [viewApprove, "post.approve"], "hoi-vien": [viewMembers, "member.view"], "doanh-nghiep": [viewBiz, "member.view"], "to-chuc": [viewOrg, "member.view"], "hoi-phi": [viewFees, "member.fee"], "lien-lac": [viewContact, "member.message"], "bao-cao": [viewReports, "report.view"], "phan-quyen": [viewRoles, "user.manage"], "nhat-ky": [viewLog, "log.view"], "cai-dat": [viewSettings] };
  function render() {
    document.documentElement.dataset.size = S.settings.size || "";
    if (!me()) return viewLogin();
    const [path, qs] = (location.hash.slice(2) || "tong-quan").split("?");
    const [route, arg] = path.split("/");
    const r = ROUTES[route] || ROUTES["tong-quan"];
    document.body.innerHTML = shell(route === "soan" ? "bai-viet" : ROUTES[route] ? route : "tong-quan");
    const m = $("#main");
    if (r[1] && !can(r[1])) m.innerHTML = `<div class="notice r">🔒 <div>Tài khoản này chưa được cấp quyền vào mục này. Xin liên hệ Quản trị hệ thống.</div></div>`;
    else r[0](m, route === "soan" ? arg : new URLSearchParams(qs || ""));
    document.title = (($("h1", m) || {}).textContent || "Quản trị") + " | VACHE";
    $("#logout").onclick = () => { log("Đăng xuất"); S.session = null; save(); location.hash = ""; render(); };
    $("#helpFab").onclick = openAssistant;
    $("#menuBtn").onclick = () => $("#side").classList.toggle("open");
    $$("#side a").forEach((a) => a.addEventListener("click", () => $("#side").classList.remove("open")));
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", render);
  render();
})();
