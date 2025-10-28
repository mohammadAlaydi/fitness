-- Row-Level Security Policies
-- Run this after 001_init.sql

-- Enable RLS on all tables
alter table public.user_profiles enable row level security;
alter table public.entries enable row level security;
alter table public.ai_responses enable row level security;
alter table public.embeddings enable row level security;
alter table public.audits enable row level security;
alter table public.usage_daily enable row level security;
alter table public.jobs enable row level security;
alter table public.api_keys enable row level security;

-- User profiles: users can read/write their own profile
create policy "profiles_owner" on public.user_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Entries: users can CRUD their own entries
create policy "entries_owner" on public.entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- AI responses: users can read responses for their entries
create policy "responses_owner" on public.ai_responses
  for select using (
    exists(
      select 1 from public.entries e 
      where e.id = ai_responses.request_id and e.user_id = auth.uid()
    )
  );

-- Embeddings: users can read their own embeddings
create policy "embeddings_owner" on public.embeddings
  for select using (auth.uid() = user_id);

-- Audits: users can read audits for their own actions or entries
create policy "audits_owner" on public.audits
  for select using (
    auth.uid() = actor_user_id 
    or exists(
      select 1 from public.entries e 
      where e.id = audits.entry_id and e.user_id = auth.uid()
    )
  );

-- Usage: users can read their own usage
create policy "usage_owner" on public.usage_daily
  for select using (auth.uid() = user_id);

-- Jobs: users can read their own jobs
create policy "jobs_owner" on public.jobs
  for select using (
    (payload->>'userId')::uuid = auth.uid()
  );

-- API keys: admin only (for now, disable RLS via service role)
create policy "api_keys_admin" on public.api_keys
  for all using (false);

-- Admin policies: users with 'admin' role can see everything
create policy "admin_all_entries" on public.entries
  for select using (
    exists(
      select 1 from public.user_profiles 
      where user_id = auth.uid() and role = 'admin'
    )
  );

create policy "admin_all_audits" on public.audits
  for select using (
    exists(
      select 1 from public.user_profiles 
      where user_id = auth.uid() and role = 'admin'
    )
  );

create policy "admin_all_jobs" on public.jobs
  for all using (
    exists(
      select 1 from public.user_profiles 
      where user_id = auth.uid() and role = 'admin'
    )
  );

