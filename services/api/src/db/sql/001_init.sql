-- AI Services Platform - Initial Schema
-- Run this in Supabase SQL Editor

-- Enable pgvector extension
create extension if not exists vector;

-- User profiles (mirrors auth.users)
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user',
  created_at timestamptz not null default now()
);

create index if not exists user_profiles_role_idx on public.user_profiles(role);

-- Entries (main content table)
create type entry_status as enum('pending','processing','ready','error');
create type review_state as enum('auto','needs_review','approved','rejected');

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null,
  status entry_status not null default 'pending',
  review review_state not null default 'auto',
  title text,
  body text,
  image_key text,
  model text,
  tokens_prompt int default 0,
  tokens_completion int default 0,
  cost_usd numeric(10,4) default 0,
  metadata jsonb default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists entries_user_id_idx on public.entries(user_id);
create index if not exists entries_status_idx on public.entries(status);
create index if not exists entries_metadata_idx on public.entries using gin (metadata);
create index if not exists entries_created_at_idx on public.entries(created_at desc);

-- AI Responses
create table if not exists public.ai_responses (
  id bigserial primary key,
  request_id uuid not null references public.entries(id) on delete cascade,
  summary text,
  action text,
  confidence numeric(4,3),
  tags text[],
  notes text,
  raw jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ai_responses_request_id_idx on public.ai_responses(request_id);

-- Embeddings (chunked vectors)
create table if not exists public.embeddings (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id uuid not null references public.entries(id) on delete cascade,
  chunk_id int not null,
  content text not null,
  embedding vector(1536) not null,
  model text not null,
  created_at timestamptz not null default now()
);

create index if not exists embeddings_user_id_idx on public.embeddings(user_id);
create index if not exists embeddings_entry_id_idx on public.embeddings(entry_id);
create index if not exists embeddings_chunk_id_idx on public.embeddings(chunk_id);

-- Vector similarity index (IVFFLAT for pgvector)
create index if not exists embeddings_ivfflat_idx on public.embeddings 
  using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- Audits
create type audit_action as enum('create','process','review_approve','review_edit','delete','gdpr_export');

create table if not exists public.audits (
  id bigserial primary key,
  actor_user_id uuid references auth.users(id),
  entry_id uuid references public.entries(id),
  action audit_action not null,
  before jsonb,
  after jsonb,
  ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists audits_entry_id_idx on public.audits(entry_id);
create index if not exists audits_actor_user_id_idx on public.audits(actor_user_id);
create index if not exists audits_created_at_idx on public.audits(created_at desc);

-- Usage aggregation
create table if not exists public.usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  actions int not null default 0,
  tokens_prompt int not null default 0,
  tokens_completion int not null default 0,
  cost_usd numeric(10,4) not null default 0,
  primary key (user_id, day)
);

-- Jobs (for idempotency and tracking)
create type job_status as enum('queued','running','failed','succeeded');

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  status job_status not null default 'queued',
  attempts int not null default 0,
  last_error text,
  payload jsonb not null,
  scheduled_for timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists jobs_status_idx on public.jobs(status);
create index if not exists jobs_created_at_idx on public.jobs(created_at desc);

-- API keys for webhooks/partners
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  token_hash text not null,
  scopes text[] not null default '{webhook}',
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists api_keys_scopes_idx on public.api_keys using gin (scopes);

-- ============================================================================
-- Functions and Triggers
-- ============================================================================

-- Auto-update updated_at column
create or replace function public.set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger set_entries_updated before update on public.entries 
  for each row execute function public.set_updated_at();

create trigger set_jobs_updated before update on public.jobs 
  for each row execute function public.set_updated_at();

-- Auto-bump usage when entry is ready
create or replace function public.bump_usage() returns trigger as $$
begin
  insert into public.usage_daily (user_id, day, actions, tokens_prompt, tokens_completion, cost_usd)
  values (
    new.user_id, 
    current_date, 
    1, 
    coalesce(new.tokens_prompt, 0), 
    coalesce(new.tokens_completion, 0), 
    coalesce(new.cost_usd, 0)
  )
  on conflict (user_id, day) do update set
    actions = public.usage_daily.actions + 1,
    tokens_prompt = public.usage_daily.tokens_prompt + excluded.tokens_prompt,
    tokens_completion = public.usage_daily.tokens_completion + excluded.tokens_completion,
    cost_usd = public.usage_daily.cost_usd + excluded.cost_usd;
  return new;
end;
$$ language plpgsql;

create trigger bump_usage_after_ready after update on public.entries
  for each row when (new.status = 'ready' and old.status is distinct from 'ready')
  execute function public.bump_usage();

-- Vector search function
create or replace function public.search_embeddings(
  query_embedding vector(1536),
  match_threshold float default 0.5,
  match_count int default 10,
  filter_user_id uuid default null
) returns table (
  entry_id uuid,
  chunk_id int,
  content text,
  score float,
  tags text[]
) language plpgsql as $$
begin
  return query
  select 
    e.entry_id,
    e.chunk_id,
    e.content,
    1 - (e.embedding <=> query_embedding) as score,
    coalesce((select array_agg(unnest) from unnest(en.metadata->'tags') limit 10), array[]::text[]) as tags
  from public.embeddings e
  join public.entries en on en.id = e.entry_id
  where 
    (filter_user_id is null or e.user_id = filter_user_id)
    and 1 - (e.embedding <=> query_embedding) > match_threshold
  order by e.embedding <=> query_embedding asc
  limit match_count;
end;
$$;

