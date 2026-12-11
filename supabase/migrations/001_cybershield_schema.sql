-- CyberShield AI — Module 3 PostgreSQL Schema & Row Level Security Migration
-- Run this script in the Supabase Dashboard -> SQL Editor.

-- Enable pgcrypto for gen_random_uuid() if not already enabled
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. profiles table
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. scans table (batch or single-flow scan summary)
-- ---------------------------------------------------------------------------
create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  filename text not null,
  total_flows integer not null check (total_flows >= 0),
  normal_count integer not null check (normal_count >= 0),
  suspicious_count integer not null check (suspicious_count >= 0),
  risk_breakdown jsonb not null default '{"Low": 0, "Medium": 0, "High": 0, "Critical": 0}'::jsonb,
  dataset_source text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_scans_user_created
  on public.scans (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. scan_results table (individual classified network flows)
-- ---------------------------------------------------------------------------
create table if not exists public.scan_results (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.scans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_ip text not null,
  destination_ip text not null,
  destination_port integer not null check (destination_port >= 0 and destination_port <= 65535),
  protocol text not null,
  prediction text not null,
  confidence numeric(5, 4) not null check (confidence >= 0 and confidence <= 1),
  risk_category text not null check (risk_category in ('Low', 'Medium', 'High', 'Critical')),
  created_at timestamptz not null default now()
);

create index if not exists idx_scan_results_scan_id
  on public.scan_results (scan_id);

create index if not exists idx_scan_results_user_id
  on public.scan_results (user_id);

create index if not exists idx_scan_results_scan_user_created
  on public.scan_results (scan_id, user_id, created_at asc);

-- ---------------------------------------------------------------------------
-- 4. Automatic Profile Provisioning Trigger on auth.users signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 5. Row Level Security (RLS) Policies
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.scans enable row level security;
alter table public.scan_results enable row level security;

-- profiles policies: users may only read, insert, or update their own profile
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- scans policies: strict per-user ownership isolation
drop policy if exists "Users can view own scans" on public.scans;
create policy "Users can view own scans"
  on public.scans for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own scans" on public.scans;
create policy "Users can insert own scans"
  on public.scans for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own scans" on public.scans;
create policy "Users can update own scans"
  on public.scans for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own scans" on public.scans;
create policy "Users can delete own scans"
  on public.scans for delete
  using (auth.uid() = user_id);

-- scan_results policies: strict per-user ownership + parent scan ownership verification
drop policy if exists "Users can view own scan results" on public.scan_results;
create policy "Users can view own scan results"
  on public.scan_results for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own scan results" on public.scan_results;
create policy "Users can insert own scan results"
  on public.scan_results for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.scans s
      where s.id = scan_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own scan results" on public.scan_results;
create policy "Users can delete own scan results"
  on public.scan_results for delete
  using (auth.uid() = user_id);
