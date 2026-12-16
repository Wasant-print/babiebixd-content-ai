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
    const topic = clip(body.topic, 300);
    const direction = body.direction;
    const seconds = Math.min(180, Math.max(15, Number(body.targetSeconds) || 60));
    if (!idea || !topic || !direction?.title) return reply({ error: "Idea, topic and direction are required" }, 400);
    const result = await gemini(`
คุณคือ Script Writer ของช่อง TikTok "babiebixd"
เขียนสคริปต์โดยยึดไอเดียต้นฉบับและมุมเล่าที่ Creator เลือก

ไอเดียต้นฉบับ: ${JSON.stringify(idea)}
หัวข้อ: ${JSON.stringify(topic)}
มุมเล่าที่เลือก: ${JSON.stringify(direction)}

กฎสำคัญ:
1. ห้ามเปลี่ยนหัวข้อ มุมเล่าเป็นแค่แนวทาง
2. ห้ามยัด Running, Japan, Work & Travel หรือเรื่องที่ไม่เกี่ยว
3. ห้ามแต่งประสบการณ์ เหตุการณ์ สถานที่ ตัวเลข หรือข้อเท็จจริงที่ Creator ไม่ได้ให้มา ถ้าข้อมูลไม่พอให้เล่ากลาง ๆ
4. เขียนเหมือนคนพูดกับคนดูจริง ไม่ใช่บทความ ไม่ใช้ประโยคที่ดูเหมือน AI
5. ไม่ต้องเริ่มด้วย "สวัสดีครับ" ไม่ต้องใส่ CTA ทั่วไป ห้ามพูดซ้ำเพื่อยืดความยาว
6. เขียนภาษาไทย ความยาวเมื่อพูดจริงประมาณ ${seconds} วินาที
7. แบ่งบรรทัดตามจังหวะการพูด
สไตล์ช่อง: natural, conversational, friend-like, personal ใช้คำง่าย ประโยคไม่ยาว
ไม่เป็นทางการ ไม่ลิเก ไม่ดราม่าหรือ motivational เกินไป ไม่ขายของ
Hook ต้องดึงความสนใจใน 0–5 วินาทีและเกี่ยวกับไอเดียโดยตรง
ตอนจบปิดเรื่องอย่างธรรมชาติ ไม่ต้องสรุปข้อคิดทุกครั้ง
${extra}
ตอบเป็น JSON เท่านั้น: {"opening_hook":"","middle":"","ending":""}
`, 0.7);
    if ([result.opening_hook, result.middle, result.ending].some((v) => typeof v !== "string")) {
      return reply({ error: "Invalid script response format" }, 500);
    }
    return reply({ opening_hook: result.opening_hook, middle: result.middle, ending: result.ending });
  } catch (error) {
    console.error(error);
    return reply({ error: "Unexpected server error" }, 500);
  }
});
