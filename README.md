# babiebixd Content AI

React + Vite + Supabase: Dashboard, Script Studio, Content Ideas, Analytics, Strategy, Story Bank, Content Library, Settings

## เปิดใช้ครั้งแรก
1. Supabase Dashboard > Authentication > Users > Add user (ติ๊ก Auto Confirm)
2. Authentication > Sign In / Providers: ปิด Allow new users to sign up
3. เปิด supabase/lock.sql แก้อีเมลให้ตรงกับข้อ 1 แล้วรันใน SQL Editor
4. รันแอป
   npm install
   npm run dev
5. ใช้งานจริง: npm run build แล้วอัปโฟลเดอร์ dist ขึ้นโฮสต์

หลังรัน lock.sql แอปเวอร์ชันเก่าที่ไม่มีหน้า login จะอ่านข้อมูลและเรียก AI ไม่ได้

## Secrets ใน Supabase (ไม่อยู่ในโค้ด)
GEMINI_API_KEY, IMPORT_SECRET

## โครงสร้าง
- src/pages: แต่ละหน้า
- supabase/migrations/0001_workspace.sql: รันบนโปรเจกต์แล้ว
- supabase/functions: analyze-idea, generate-script, suggest-ideas (deploy แล้ว), import-account-analytics (ของเดิม)

ไฟล์ .env มีเฉพาะค่า public ของ Supabase ห้ามใส่คีย์ลับในไฟล์นี้
