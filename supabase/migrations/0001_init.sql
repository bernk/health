-- Lab results dashboard schema.
-- Every row belongs to a Supabase Auth user; row level security keeps each
-- user's results private to them.

create table if not exists public.draws (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collected_on   date not null,
  collected_time time,
  lab            text,
  lab_no         text,
  fasting_hours  numeric,
  source         text,
  created_at     timestamptz not null default now(),
  unique (user_id, lab_no)
);

create table if not exists public.results (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  draw_id     uuid not null references public.draws (id) on delete cascade,
  analyte     text not null,
  label       text,
  value       numeric,
  value_text  text not null,
  flag        text,
  ref_low     numeric,
  ref_high    numeric,
  ref_text    text,
  unit        text,
  created_at  timestamptz not null default now(),
  unique (draw_id, analyte)
);
create index if not exists results_user_analyte on public.results (user_id, analyte);

create table if not exists public.goals (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  analyte     text not null,
  target      numeric not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, analyte)
);

alter table public.draws   enable row level security;
alter table public.results enable row level security;
alter table public.goals   enable row level security;

create policy "own draws"   on public.draws   for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own results" on public.results for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own goals"   on public.goals   for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
