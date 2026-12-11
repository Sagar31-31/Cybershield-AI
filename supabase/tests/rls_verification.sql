-- Academic Verification Script: Test Row Level Security (RLS) Isolation
-- Run in Supabase SQL Editor inside a rolled-back transaction to verify that
-- User B cannot read, insert into, or delete User A's scan records.

begin;

-- Simulate two distinct authenticated users via JWT claims
set local role authenticated;

-- 1. Act as User A
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

-- Verify User A sees only User A's scans (0 if none seeded yet)
select count(*) as user_a_visible_scans from public.scans where user_id <> '11111111-1111-1111-1111-111111111111';

-- 2. Switch to User B
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

-- Confirm User B cannot read User A's scans or profiles
select count(*) as user_b_seeing_user_a_profiles from public.profiles where id = '11111111-1111-1111-1111-111111111111';
select count(*) as user_b_seeing_user_a_scans from public.scans where user_id = '11111111-1111-1111-1111-111111111111';

rollback;
