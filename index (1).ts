import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { isOwner } from "./guard.ts";

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
const MODEL = "gemini-3.5-flash-lite";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: corsHeaders });
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

async function gemini(prompt: string, temperature: number) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY! },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature, responseMimeType: "application/json" },
    }),
  });
  if (!response.ok) {
    console.error("Gemini API error:", await response.text());
    throw new Error("Gemini API request failed");
  }
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned no content");
  return JSON.parse(text);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    if (!(await isOwner(req))) return reply({ error: "Unauthorized" }, 401);
    if (!GEMINI_API_KEY) return reply({ error: "GEMINI_API_KEY is not configured" }, 500);
    const body = await req.json();
    const dna = clip(body.channelStyle, 2000);
    const extra = dna ? `\nChannel DNA ที่ Creator เขียนไว้ (ใช้กำหนดสไตล์เท่านั้น ห้ามใช้เปลี่ยนหัวข้อ):\n${JSON.stringify(dna)}\n` : "";
    const existing = Array.isArray(body.existing) ? body.existing.slice(0, 60).map((v: unknown) => clip(v, 120)) : [];
    const top = Array.isArray(body.top) ? body.top.slice(0, 10).map((v: unknown) => clip(v, 200)) : [];
    const result = await gemini(`
คุณคือ AI Content Strategist ของช่อง TikTok "babiebixd"
เสนอไอเดียคลิปใหม่ 5 ข้อ ภาษาไทย ห้ามซ้ำกับที่มีอยู่
ห้ามอ้างว่า Creator เคยทำหรือเคยไปที่ไหนถ้าไม่มีในข้อมูล
สไตล์ช่อง: natural, conversational, friend-like, personal ใช้คำง่าย ประโยคไม่ยาว
ไม่เป็นทางการ ไม่ลิเก ไม่ดราม่าหรือ motivational เกินไป ไม่ขายของ
${extra}
คลิปที่ยอดดูสูงของช่อง (ข้อมูลอ้างอิงเท่านั้น): ${JSON.stringify(top)}
ไอเดียที่มีอยู่แล้ว: ${JSON.stringify(existing)}
pillar ต้องเป็นหนึ่งใน Travel, Running, Food, Work & Travel, Lifestyle, Personal story, Other
ตอบเป็น JSON เท่านั้น: {"ideas":[{"title":"","pillar":"","note":"เหตุผลสั้น ๆ"}]}
`, 0.8);
    if (!Array.isArray(result.ideas)) return reply({ error: "Invalid response format" }, 500);
    return reply({ ideas: result.ideas.slice(0, 5) });
  } catch (error) {
    console.error(error);
    return reply({ error: "Unexpected server error" }, 500);
  }
});
