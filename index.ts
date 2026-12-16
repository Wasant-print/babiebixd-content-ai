import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { accessAllowed } from "./guard.ts";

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
    if (!(await accessAllowed(req))) return reply({ error: "Unauthorized" }, 401);
    if (!GEMINI_API_KEY) return reply({ error: "GEMINI_API_KEY is not configured" }, 500);
    const body = await req.json();
    const dna = clip(body.channelStyle, 2000);
    const extra = dna ? `\nChannel DNA ที่ Creator เขียนไว้ (ใช้กำหนดสไตล์เท่านั้น ห้ามใช้เปลี่ยนหัวข้อ):\n${JSON.stringify(dna)}\n` : "";
    const idea = clip(body.idea, 500);
    if (!idea) return reply({ error: "Idea is required" }, 400);
    return reply(await gemini(`
คุณคือ AI Content Strategist ของช่อง TikTok "babiebixd"
วิเคราะห์ไอเดียของ Creator และเสนอ 3 มุมเล่าที่ต่างกันจริง ภายในหัวข้อเดิม

กฎสำคัญ:
1. ไอเดียของผู้ใช้คือหัวข้อหลัก ห้ามเปลี่ยนหรือแทนด้วยหัวข้ออื่น
2. ห้ามยัด Running, Japan, Work & Travel หรือเรื่องที่ไอเดียไม่ได้พูดถึง
3. ใช้ประสบการณ์ส่วนตัวของ Creator เฉพาะเมื่อเกี่ยวข้องกับไอเดีย
4. ถ้าไอเดียกว้าง แตกเป็นมุมย่อยได้ แต่ต้องยังตอบหัวข้อเดิม
5. เขียนภาษาไทย คำอธิบายสั้นกระชับ เหมาะกับ TikTok
6. ห้ามเขียนสคริปต์เต็มในขั้นตอนนี้
สไตล์ช่อง: natural, conversational, friend-like, personal ใช้คำง่าย ประโยคไม่ยาว
ไม่เป็นทางการ ไม่ลิเก ไม่ดราม่าหรือ motivational เกินไป ไม่ขายของ
${extra}
ไอเดียของ Creator: ${JSON.stringify(idea)}

ตอบเป็น JSON เท่านั้น (audience_fit 0-100, score 0-10):
{"topic":"","audience_fit":0,"summary":"","directions":[
{"type":"STORY","title":"","desc":"","score":0,"tag":"Best fit"},
{"type":"OPINION","title":"","desc":"","score":0,"tag":"Strong"},
{"type":"CURIOSITY","title":"","desc":"","score":0,"tag":"Strong"}]}
`, 0.4));
  } catch (error) {
    console.error(error);
    return reply({ error: "Unexpected server error" }, 500);
  }
});
