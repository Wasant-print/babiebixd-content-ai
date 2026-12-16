-- ปิดแอปให้เจ้าของใช้คนเดียว
-- ทำหลังจากสร้างผู้ใช้ใน Authentication > Users แล้ว  แก้อีเมลบรรทัดล่างก่อนรัน
begin;
insert into public.app_owners (email) values (lower('YOUR_EMAIL@example.com'));
do $$ begin
  if exists (select 1 from public.app_owners where email = 'your_email@example.com') then
    raise exception 'ยังไม่ได้แก้อีเมล';
  end if;
  if not exists (select 1 from auth.users u join public.app_owners o on o.email = lower(u.email) where u.email_confirmed_at is not null) then
    raise exception 'ไม่พบผู้ใช้ที่ยืนยันแล้วด้วยอีเมลนี้';
  end if;
end $$;

drop policy "Allow public access to scripts" on public.scripts;
drop policy "Allow public access to video analytics" on public.video_analytics;
drop policy "Allow public read daily account analytics" on public.daily_account_analytics;
create policy owner_all on public.scripts for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.video_analytics for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_read on public.daily_account_analytics for select to authenticated using (public.is_owner());
revoke all on public.scripts, public.video_analytics, public.daily_account_analytics from anon;
commit;
