-- Lab results dashboard schema (Postgres / Neon).
-- The API creates these tables automatically on first use; this file is the reference copy.

create table if not exists draws (
  id             uuid primary key default gen_random_uuid(),
  collected_on   date not null,
  collected_time time,
  lab            text,
  lab_no         text unique,
  fasting_hours  numeric,
  source         text,
  created_at     timestamptz not null default now()
);

create table if not exists results (
  id          uuid primary key default gen_random_uuid(),
  draw_id     uuid not null references draws (id) on delete cascade,
  analyte     text not null,
  label       text,
  value       numeric,
  value_text  text not null,
  flag        text,
  ref_low     numeric,
  ref_high    numeric,
  ref_text    text,
  unit        text,
  unique (draw_id, analyte)
);
create index if not exists results_analyte on results (analyte);

create table if not exists goals (
  analyte     text primary key,
  target      numeric not null,
  updated_at  timestamptz not null default now()
);
