-- SJTU Student Sleep Support MVP — Supabase / PostgreSQL Schema (Week 2-3 Cloud Ready)
-- Aligns 1:1 with web/src/lib/types.ts and SleepRepository

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id text primary key,
  display_name text not null default 'SJTU 同学',
  target_bedtime text not null default '23:30', -- HH:mm (Asia/Shanghai)
  wake_time_target text not null default '07:30', -- HH:mm
  chronotype text not null default 'evening' check (chronotype in ('early', 'intermediate', 'evening')),
  morning_8am_days integer[] not null default '{1,3,5}',
  chosen_helpers text[] not null default '{grayscale,mindful_pause_shortcut}',
  me_time_minutes integer not null default 15 check (me_time_minutes between 5 and 60),
  shortcut_token text not null unique,
  pilot_phase text not null default 'baseline' check (pilot_phase in ('baseline', 'intervention')),
  pilot_start_date date not null default current_date,
  canvas_ics_url text,
  canvas_last_synced_at timestamptz,
  canvas_etag text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.deadlines (
  id text primary key,
  profile_id text not null references public.profiles(id) on delete cascade,
  uid text,
  title text not null,
  course_code text,
  course_name text,
  due_at timestamptz not null,
  url text,
  description text,
  source text not null check (source in ('canvas_ics', 'canvas_demo', 'manual')),
  status text not null default 'active' check (status in ('active', 'parked', 'done')),
  concrete_next_step text,
  parked_slot text,
  sealed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists deadlines_profile_uid_idx
  on public.deadlines (profile_id, uid)
  where uid is not null;

create index if not exists deadlines_profile_due_idx
  on public.deadlines (profile_id, due_at);

create table if not exists public.sleep_sessions (
  id text primary key,
  profile_id text not null references public.profiles(id) on delete cascade,
  sleep_date date not null,
  tier text not null check (tier in ('tier_a_apple_watch', 'tier_b_apple_health_sync', 'manual_watch', 'zero_wearable')),
  source_name text not null,
  bedtime_start timestamptz not null,
  wake_time timestamptz not null,
  time_in_bed_min integer not null,
  total_sleep_min integer not null,
  sleep_efficiency_pct numeric(5,2),
  core_min integer,
  deep_min integer,
  rem_min integer,
  awake_min integer,
  unspecified_min integer,
  hrv_sdnn_ms numeric(6,2),
  resting_hr_bpm numeric(5,2),
  naps_count integer not null default 0,
  raw_sample_count integer not null default 0,
  ingested_at timestamptz not null default now()
);

create unique index if not exists sleep_sessions_profile_date_idx
  on public.sleep_sessions (profile_id, sleep_date);

create table if not exists public.evening_shutdowns (
  id text primary key,
  profile_id text not null references public.profiles(id) on delete cascade,
  evening_date date not null,
  sleep_date date not null,
  me_time_budget_min integer not null default 15,
  me_time_completed boolean not null default false,
  parked_deadline_ids text[] not null default '{}',
  concrete_next_steps jsonb not null default '[]'::jsonb,
  card_sealed boolean not null default false,
  if_then_trigger text,
  if_then_action text,
  cause_tag text check (cause_tag in ('rbp', 'ddl', 'phone')),
  late_night_recovery_used boolean not null default false,
  mindful_pause_aborted_count integer not null default 0,
  breakpoint_bookmark text,
  bedtime_proxy_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists evening_shutdowns_profile_sleep_date_idx
  on public.evening_shutdowns (profile_id, sleep_date);

create table if not exists public.morning_checkins (
  id text primary key,
  profile_id text not null references public.profiles(id) on delete cascade,
  sleep_date date not null,
  intended_bedtime text not null,
  actual_bedtime timestamptz not null,
  wake_time timestamptz not null,
  sleep_onset_latency_min integer not null check (sleep_onset_latency_min between 0 and 300),
  total_sleep_min integer not null check (total_sleep_min between 0 and 960),
  sqs_score integer not null check (sqs_score between 0 and 10),
  morning_energy integer not null check (morning_energy between 1 and 5),
  cause_tag text check (cause_tag in ('rbp', 'ddl', 'phone')),
  wearable_tier text not null check (wearable_tier in ('tier_a_apple_watch', 'tier_b_apple_health_sync', 'manual_watch', 'zero_wearable')),
  linked_sleep_session_id text references public.sleep_sessions(id) on delete set null,
  bedtime_delay_gap_min integer not null,
  pacing_advice jsonb not null,
  created_at timestamptz not null default now()
);

create unique index if not exists morning_checkins_profile_date_idx
  on public.morning_checkins (profile_id, sleep_date);

-- Note: Enable RLS before multi-user campus beta deployment:
-- alter table public.profiles enable row level security;
-- alter table public.deadlines enable row level security;
-- alter table public.sleep_sessions enable row level security;
-- alter table public.evening_shutdowns enable row level security;
-- alter table public.morning_checkins enable row level security;
