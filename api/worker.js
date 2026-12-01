/**
 * VACHE — Máy chủ AI trung gian cho trang quản trị (Cloudflare Worker).
 * Trình duyệt gửi { provider, task, text, image? } → Worker gọi AI đã chọn → trả { text }.
 * provider: "claude" (mặc định) | "openai" (ChatGPT) | "gemini".
 * GET → cho biết AI nào đã được cấu hình khóa.
 * Các khóa API chỉ nằm ở đây (wrangler secret), không bao giờ gửi xuống trình duyệt.
 */
import Anthropic from "@anthropic-ai/sdk";
import { callOpenAI, callGemini, ProviderError } from "./providers-other.js";

const MODEL = "claude-opus-5-5";

const BASE = `Bạn là trợ lý biên tập của Hội Giáo dục Chăm sóc Sức khỏe Cộng đồng Việt Nam (VACHE).
Người dùng phần lớn trên 65 tuổi. Viết tiếng Việt chuẩn, trang trọng, câu ngắn, dễ hiểu.
Giữ nguyên tên người, tên đơn vị, số liệu, ngày tháng; không bịa thêm sự kiện hay số liệu.
Chỉ trả về kết quả, không giải thích, không chào hỏi, không dùng Markdown.`;

const TASKS = {
  chinh_ta: { max: 8000, prompt: "Sửa lỗi chính tả, dấu câu, viết hoa tên riêng và địa danh trong văn bản sau. Không đổi ý, không thêm bớt nội dung. Mỗi đoạn trên một dòng." },
  de_doc: { max: 8000, prompt: "Viết lại văn bản sau cho người cao tuổi dễ đọc: câu ngắn, đoạn ngắn, từ ngữ thông dụng. Giữ đủ thông tin. Mỗi đoạn trên một dòng." },
  sapo: { max: 1000, prompt: "Viết đoạn sapo (tóm tắt đầu bài) 2–3 câu, tối đa 60 từ, nêu ai – làm gì – ở đâu – khi nào, cho bài báo sau." },
  tieu_de: { max: 1000, prompt: "Đề xuất 5 tiêu đề báo chí cho bài sau, mỗi tiêu đề tối đa 15 từ, chính xác, không giật gân. Đánh số 1–5, mỗi tiêu đề một dòng, tiêu đề tốt nhất đứng đầu." },
  kiem_tra: { max: 2000, prompt: `Kiểm tra bài sau trước khi đăng trên trang web của một hội nghề nghiệp về sức khỏe. Liệt kê ngắn gọn, mỗi ý một dòng, bắt đầu bằng ⚠️ (cần sửa) hoặc ℹ️ (gợi ý) hoặc ✅ (đạt):
- Lời quảng cáo thuốc, thực phẩm bảo vệ sức khỏe, mỹ phẩm, dịch vụ y tế trái quy định (ví dụ: "chữa khỏi", "thay thế thuốc chữa bệnh", cam kết hiệu quả).
- Thông tin y khoa có thể sai hoặc gây hại.
- Thiếu thông tin cơ bản (thời gian, địa điểm, đơn vị tổ chức).
- Nội dung nhạy cảm chính trị, xúc phạm, lộ thông tin cá nhân của người bệnh.
Nếu không có vấn đề, trả về một dòng ✅.` },
  viet_tu_y: { max: 4000, prompt: "Từ các ý chính sau, viết một bản tin 150–300 từ cho trang web của Hội. Chỉ dùng thông tin có trong ý chính. Trả về HTML gồm các thẻ <p> (có thể dùng <h2> cho tiêu đề phụ), không có thẻ khác." },
  chu_thich_anh: { max: 500, prompt: "Viết một câu chú thích ảnh (tối đa 30 từ) cho ảnh hoạt động của Hội, bắt đầu bằng 'Ảnh: '. Mô tả đúng những gì thấy trong ảnh, không đoán tên người." },
  soan_tin: { max: 1000, prompt: "Viết lại tin nhắn sau gửi hội viên cao tuổi: lễ phép, ấm áp, ngắn gọn (dưới 80 từ), xưng hô trang trọng. Giữ nguyên mọi chỗ trong ngoặc nhọn như {ten}, {sotien}, {nam}, {han} và mọi dấu “…” cần điền." },
  hoi_dap: { max: 1000, prompt: `Trả lời câu hỏi về cách dùng trang quản trị VACHE, tối đa 6 bước đánh số, lời lẽ lễ phép, đơn giản.
Chức năng có: Viết bài mới (gõ hoặc bấm 🎤 nói thành chữ; khung vàng Trợ lý AI: sửa chính tả, viết lại dễ đọc, viết sapo, gợi ý tiêu đề, kiểm tra trước khi đăng, viết bài từ ý chính), chọn Ảnh đại diện (xoay, làm sáng, cắt khung, tự nén), Lưu nháp, Gửi duyệt; Duyệt bài (Duyệt & đăng hoặc Trả lại kèm lời nhắn); Hội viên (thêm, sửa, lọc theo loại hội viên/chức danh/đơn vị, xuất và nhập Excel, nhắc hội phí); Doanh nghiệp; Cơ cấu tổ chức; Phân quyền (chỉ Quản trị hệ thống); Nhật ký; Cài đặt cỡ chữ.
Nếu câu hỏi ngoài phạm vi, đề nghị gọi Văn phòng TW Hội 0868 871 676.` }
};

function cors(env, origin) {
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin : allowed[0] || "null",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin"
  };
}
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });

export default {
  async fetch(request, env) {
    const h = cors(env, request.headers.get("Origin") || "");
    if (request.method === "OPTIONS") return new Response(null, { headers: h });
    if (!env.ADMIN_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.ADMIN_TOKEN}`) return json({ error: "Sai mã truy cập" }, 401, h);
    const available = { claude: !!env.ANTHROPIC_API_KEY, openai: !!(env.OPENAI_API_KEY && env.OPENAI_MODEL), gemini: !!(env.GEMINI_API_KEY && env.GEMINI_MODEL) };
    if (request.method === "GET") return json({ providers: available }, 200, h);
    if (request.method !== "POST") return json({ error: "Chỉ nhận GET hoặc POST" }, 405, h);

    let body;
    try { body = await request.json(); } catch { return json({ error: "Dữ liệu không hợp lệ" }, 400, h); }
    const task = TASKS[body.task];
    if (!task) return json({ error: "Tác vụ không hỗ trợ" }, 400, h);
    const provider = body.provider || "claude";
    if (!(provider in available)) return json({ error: "AI không hỗ trợ" }, 400, h);
    if (!available[provider]) return json({ error: "AI này chưa được cài khóa trên máy chủ" }, 400, h);
    const text = String(body.text || "").slice(0, 20000);

    let image;
    if (body.task === "chu_thich_anh") {
      const m = /^data:(image\/(?:webp|png|jpeg|gif));base64,(.+)$/.exec(body.image || "");
      if (!m || m[2].length > 5_000_000) return json({ error: "Ảnh không hợp lệ hoặc quá lớn" }, 400, h);
      image = { mediaType: m[1], data: m[2] };
    } else if (!text.trim()) {
      return json({ error: "Chưa có nội dung" }, 400, h);
    }
    const prompt = `${task.prompt}\n\n<noi_dung>\n${text}\n</noi_dung>`;

    if (provider !== "claude") {
      try {
        const r = await (provider === "openai" ? callOpenAI : callGemini)(env, { system: BASE, prompt, image, maxTokens: task.max });
        return json(r, 200, h);
      } catch (e) {
        if (e instanceof ProviderError) return json({ error: e.status === 429 ? "Trợ lý đang bận, xin thử lại sau ít phút." : e.message }, e.status === 429 ? 429 : 502, h);
        return json({ error: "Không kết nối được máy chủ AI" }, 502, h);
      }
    }

    const content = [];
    if (image) content.push({ type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } });
    content.push({ type: "text", text: prompt });

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      const msg = await client.beta.messages.create({
        model: MODEL,
        max_tokens: task.max,
        output_config: { effort: "low" }, // tác vụ biên tập ngắn: ưu tiên nhanh
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default", // nếu bị bộ lọc an toàn từ chối, máy chủ tự chạy lại bằng mô hình dự phòng
        system: BASE,
        messages: [{ role: "user", content }]
      });
      if (msg.stop_reason === "refusal") return json({ error: "Trợ lý không xử lý được nội dung này. Xin sửa lại hoặc làm thủ công." }, 422, h);
      const out = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
      return json({ text: out, truncated: msg.stop_reason === "max_tokens" }, 200, h);
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return json({ error: "Trợ lý đang bận, xin thử lại sau ít phút." }, 429, h);
      if (e instanceof Anthropic.APIError) return json({ error: "Máy chủ AI lỗi (" + (e.status || "mạng") + ")" }, 502, h);
      return json({ error: "Lỗi không xác định" }, 500, h);
    }
  }
};
