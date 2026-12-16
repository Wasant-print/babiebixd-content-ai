-- เพิ่มอย่างเดียว ไม่แตะตารางเดิม
create table public.app_owners (email text primary key check (email = lower(email)));
alter table public.app_owners enable row level security;
revoke all on public.app_owners from anon, authenticated;

create function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join public.app_owners o on o.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  )
$$;

-- ใช้ใน Edge Functions: เปิดอยู่จนกว่าจะลงทะเบียนเจ้าของคนแรก
create function public.access_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.app_owners) or public.is_owner()
$$;

create table public.content_ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 500),
  note text,
  pillar text not null default 'Other',
  status text not null default 'idea' check (status in ('idea','in_progress','ready_to_record','published')),
  planned_date date,
  created_at timestamptz not null default now()
);
create table public.stories (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 200),
  body text not null default '',
  pillar text not null default 'Personal story',
  created_at timestamptz not null default now()
);
create table public.channel_settings (
  id int primary key default 1 check (id = 1),
  display_name text not null default 'Bird',
  channel_dna text not null default '',
  target_seconds int not null default 60 check (target_seconds between 15 and 180),
  weekly_goal int not null default 3 check (weekly_goal between 1 and 21),
  updated_at timestamptz not null default now()
);
insert into public.channel_settings (id) values (1);

alter table public.content_ideas enable row level security;
alter table public.stories enable row level security;
alter table public.channel_settings enable row level security;
revoke all on public.content_ideas, public.stories, public.channel_settings from anon;
create policy owner_all on public.content_ideas for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.stories for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.channel_settings for all to authenticated using (public.is_owner()) with check (public.is_owner());
