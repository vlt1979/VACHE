/**
 * Gọi ChatGPT (OpenAI) và Gemini (Google) qua REST API chính thức của từng hãng.
 * Đầu vào chung: { system, prompt, image?: {mediaType, data}, maxTokens }. Đầu ra: { text, truncated }.
 * Tên mô hình đặt trong wrangler.toml (OPENAI_MODEL, GEMINI_MODEL) — đổi khi hãng ra mô hình mới.
 */
export class ProviderError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export async function callOpenAI(env, { system, prompt, image, maxTokens }) {
  const userContent = [{ type: "text", text: prompt }];
  if (image) userContent.unshift({ type: "image_url", image_url: { url: `data:${image.mediaType};base64,${image.data}` } });
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      max_completion_tokens: maxTokens,
      messages: [{ role: "system", content: system }, { role: "user", content: userContent }]
    })
  });
  if (!r.ok) throw new ProviderError(r.status, "ChatGPT lỗi " + r.status);
  const j = await r.json();
  const c = j.choices?.[0];
  return { text: (c?.message?.content || "").trim(), truncated: c?.finish_reason === "length" };
}

export async function callGemini(env, { system, prompt, image, maxTokens }) {
  const parts = [{ text: prompt }];
  if (image) parts.unshift({ inline_data: { mime_type: image.mediaType, data: image.data } });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`;
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts }],
      generationConfig: { maxOutputTokens: maxTokens }
    })
  });
  if (!r.ok) throw new ProviderError(r.status, "Gemini lỗi " + r.status);
  const j = await r.json();
  const cand = j.candidates?.[0];
  if (!cand) throw new ProviderError(422, "Gemini không trả kết quả cho nội dung này.");
  return { text: (cand.content?.parts || []).map((p) => p.text || "").join("").trim(), truncated: cand.finishReason === "MAX_TOKENS" };
}
