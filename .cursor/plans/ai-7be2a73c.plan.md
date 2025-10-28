<!-- 7be2a73c-52ce-4e87-94c5-5ad65d5550f5 4be0e826-6498-42b0-bf54-15d3f0e21ca5 -->
# AI Services Platform – Architecture and Implementation Plan

## Executive Summary

- Build a multi-tenant AI services platform across Next.js (web), React Native (mobile), Express (backend), n8n (workflows), Supabase (Auth + Postgres + pgvector), Redis (cache/rate limits), and S3-compatible storage.
- Orchestrate multi-model LLMs (OpenAI, Anthropic, Google) with caching, fallback, and budget control; use cheaper models for summaries and stronger models for reasoning.
- Ship MVP in ~4–6 weeks for a single senior dev, then Beta and Production with observability, security, and cost controls.
- Dockerize everything; deploy web on Vercel, backend and n8n on Cloud Run or Render; CI/CD via GitHub Actions; monitor via Sentry + Prometheus/Grafana and centralized logs.

## A. Phased Project Plan (MVP → Beta → Production v1)

### Phase 1: MVP Prototype (Weeks 1–4)

Sprints are 1-week. A single senior dev could parallelize some tasks; estimates assume focused execution.

- Sprint 1 (Week 1)
        - Deliverables: Repo scaffolds, Docker Compose, Supabase setup, Redis/MinIO/n8n local, base Express API, health checks.
        - Tasks:
                - Initialize monorepo (pnpm workspaces): apps/web (Next.js), apps/mobile (Expo), services/api (Express), infra/docker.
                - Wire Supabase Auth (email+magic link) in web/mobile; JWT passthrough to backend.
                - Set up S3-compatible (MinIO for local), Redis, and n8n in docker-compose.
        - Acceptance: `docker compose up` runs API, n8n, Redis, MinIO; web/mobile auth works.

- Sprint 2 (Week 2)
        - Deliverables: Image Upload (presign), Create Entry API, basic n8n flow that processes entries and stores results.
        - Tasks:
                - Implement `/uploads/presign`, `/entries` (create), `/entries/:id/process`.
                - n8n: Webhook → fetch file → LLM vision → persist result → emit event.
                - DB tables for users, entries, embeddings (skeleton), audits, jobs.
        - Acceptance: Postman/curl E2E: upload image → create entry → n8n processes → DB populated.

- Sprint 3 (Week 3)
        - Deliverables: RAG query endpoint, vectorization pipeline, basic search UI.
        - Tasks:
                - Compute embeddings (OpenAI text-embedding-3-small) and store in pgvector.
                - `/search` endpoint (hybrid text + vector with metadata filters).
                - Next.js page with basic query UI; mobile screen for query.
        - Acceptance: Search returns relevant entries with scores; perf < 500ms for k≤10.

- Sprint 4 (Week 4)
        - Deliverables: Human review flow, usage tracking, basic admin metrics.
        - Tasks:
                - Review endpoints (approve/edit) that re-embed; audits table and hooks.
                - Usage table and `/usage/me`; admin `/admin/metrics` and `/admin/queue`.
                - Sentry + Prometheus metrics endpoint.
        - Acceptance: Approve/edit round-trips; metrics visible; Sentry shows test error.

### Phase 2: Beta Pilot (Weeks 5–8)

- Sprint 5 (Week 5): LLM orchestration & caching
        - Multi-model router with budget/fallback; Redis cache; deterministic prompts.
        - Acceptance: Can set model policy per route; cache hit rate visible in metrics.

- Sprint 6 (Week 6): Mobile polish + notifications
        - RN: Upload, history, review screens; push notifications; deep links.
        - n8n: Slack/Email alerts for low-confidence items.

- Sprint 7 (Week 7): Security & compliance
        - GDPR export/delete endpoints; audit log completeness; IP allowlist for admin.
        - TLS everywhere; secrets rotation playbooks.

- Sprint 8 (Week 8): Reliability & cost control
        - Retries/idempotency; backpressure; token spend guardrails; cost dashboards.

### Phase 3: Production v1 (Weeks 9–12)

- Sprint 9 (Week 9): Scale & performance
        - Read replicas, pgbouncer, query tuning; Redis cluster ready; rate limits.

- Sprint 10 (Week 10): Observability maturity
        - Grafana dashboards, alerts for LLM error spikes, latency, spend.

- Sprint 11 (Week 11): Hardening
        - Pen test fixes; WAF/CDN; chaos drills; backup/restore DR test.

- Sprint 12 (Week 12): Launch & rollback
        - CI/CD gates, progressive rollout; rollback runbooks; migration safety nets.

## B. Scalable Architecture (Text Diagram)

- Clients (stateless):
        - Next.js (Vercel) – serverless pages/routes, fetches backend.
        - React Native (Expo) – calls backend.
- Backend (stateful services behind load balancer):
        - Express API (Cloud Run/Render) – REST + optional GraphQL; horizontal scale; stateless containers.
        - Background workers (same codebase) – queue consumers for jobs.
- Orchestration: n8n (Cloud Run/Render/n8n.cloud) – webhook-triggered flows calling LLMs, Notion, backend.
- Data:
        - Supabase (managed Postgres + Auth + pgvector) – stateful, read replicas for scale.
        - Redis (managed, e.g., Upstash/Redis Cloud) – cache, rate-limits, sessions.
        - S3-compatible storage (Supabase Storage or AWS S3) – objects; versioning enabled.
        - Notion – human KB; external API.
- Observability:
        - Sentry SDKs; Prometheus scraping `/metrics`; Grafana; Logs via Loki/Datadog.
- LLM Providers:
        - OpenAI, Anthropic, Google: routed via backend service with fallback and cost caps.

Data Flow:

1. Client uploads → gets presigned URL → uploads to S3 → calls Create Entry.
2. API enqueues job or calls n8n webhook; n8n fetches file, runs LLM, persists.
3. API computes embeddings and upserts into `embeddings` table.
4. Query hits `/search`: combine text filter + vector similarity; render results.
5. Low-confidence → n8n posts to Slack/Notion for human review; review actions call API.

Failover/Resilience:

- Multi-LLM fallback chain; retries with exponential backoff; idempotency keys.
- Redis circuit breakers; degraded mode returns cached results.
- S3 with regional redundancy; DB automated backups; read replicas.

Scaling:

- Horizontally scale API/worker/n8n containers; state in Postgres/Redis/S3.
- Serverless Vercel handles web scale; API is stateless; Redis is external.

## C. Key Tech Decisions & Trade-offs

- Supabase over self-managed Postgres: managed Auth + pgvector + storage; faster MVP; trade-off is vendor limits, mitigated by standard Postgres APIs.
- Redis vs in-memory: required for horizontal scaling and cross-pod rate-limits; small added cost.
- Cloud Run over VPS: autoscaling + managed TLS; slightly higher cost vs DIY; pick Cloud Run.
- Prisma ORM: dev velocity and safety with Postgres; trade-off is an abstraction layer.
- S3 storage: Supabase Storage for MVP simplicity; can switch to AWS S3 later.
- n8n vs code-only flows: faster to iterate; keep critical logic in API to avoid lock-in.

## D. Concrete Implementation Plan

### D.1 Backend API Endpoints

Auth: Supabase JWT via `Authorization: Bearer <token>`; scopes via RBAC claim `role` and API keys for webhooks.

```http
POST /api/uploads/presign
Req: { "filename": "image.jpg", "contentType": "image/jpeg", "checksum": "base64sha256" }
Res: { "uploadUrl": "...", "key": "uploads/u123/2025/10/uuid.jpg", "publicUrl": "...", "expiresInSec": 900 }
Scopes: user
```



```http
POST /api/entries
Req: { "title": "string", "text": "string?", "imageKey": "s3-key?", "source": "web|mobile|api", "metadata": {} }
Res: { "id": "uuid", "status": "pending", "createdAt": "iso" }
Scopes: user
```



```http
POST /api/entries/webhook
Headers: X-Api-Key: <webhook key>
Req: { "externalId": "string?", "title": "string?", "text": "string?", "imageUrl": "https://...", "source": "partner" }
Res: { "id": "uuid", "status": "queued" }
Scopes: webhook
```



```http
POST /api/entries/:id/process
Req: { "force": false }
Res: { "jobId": "uuid", "status": "queued" }
Scopes: service|admin|owner
```



```http
POST /api/entries/:id/review
Req: { "approved": true, "edits": { "title": "string?", "text": "string?", "tags": ["..."] } }
Res: { "id": "uuid", "status": "approved|changes_requested", "reembedded": true }
Scopes: user (owner) or reviewer role
```



```http
GET /api/search?q=string&k=10&filters=JSON
Res: { "results": [ { "entryId": "uuid", "score": 0.83, "summary": "...", "tags": ["..."], "snippets": ["..."] } ], "answer": { "summary": "...", "confidence": 0.76 } }
Scopes: user
```



```http
GET /api/usage/me?period=monthly
Res: { "period": "2025-10", "actions": 123, "tokens": { "prompt": 100k, "completion": 30k }, "costUsd": 12.34 }
Scopes: user
```



```http
GET /api/admin/metrics
Res: text/plain (Prometheus metrics) or JSON summary
Scopes: admin + IP allowlist
```



```http
GET /api/admin/queue
Res: { "queued": 12, "inFlight": 3, "failed": 1 }
POST /api/admin/jobs/:id/retry
Res: 200
Scopes: admin
```

GDPR

```http
GET /api/users/me/export
DELETE /api/users/me
Res: 202 accepted, deletion scheduled; audit recorded
```

### D.2 Database Schema (Postgres + pgvector)

```sql
-- Extensions
create extension if not exists vector;

-- Users are managed by Supabase auth.users; mirror minimal profile
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user',
  created_at timestamptz not null default now()
);
create index on public.user_profiles(role);

-- Entries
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
create index on public.entries(user_id);
create index on public.entries(status);
create index on public.entries(using gin (metadata));

-- Embeddings (chunked)
create table if not exists public.embeddings (
  id bigserial primary key,
  entry_id uuid not null references public.entries(id) on delete cascade,
  chunk_id int not null,
  content text not null,
  embedding vector(1536) not null,
  model text not null,
  created_at timestamptz not null default now()
);
create index on public.embeddings(entry_id);
create index on public.embeddings(chunk_id);
create index if not exists embeddings_ivfflat on public.embeddings using ivfflat (embedding vector_cosine_ops) with (lists = 100);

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
create index on public.audits(entry_id);
create index on public.audits(actor_user_id);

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
create index on public.jobs(status);

-- API keys for webhooks/partners
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  token_hash text not null,
  scopes text[] not null default '{webhook}',
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.api_keys(using gin (scopes));
```

### D.3 File Storage Layout & Retention

- Buckets: `uploads`, `processed`, `thumbnails`.
- Keys: `uploads/{userId}/yyyy/mm/dd/{uuid}.{ext}`; `processed/{entryId}/artifact.json`.
- Retention: raw uploads 90 days (auto-lifecycle delete); processed artifacts retained; thumbnails 180 days.
- Versioning: enabled; server-side encryption (SSE-S3 or KMS).

### D.4 n8n Flow Definitions (pseudo-JSON)

```json
{
  "name": "Process Entry",
  "nodes": [
    { "type": "Webhook", "config": { "path": "/n8n/entry-created", "methods": ["POST"], "auth": "apiKey" } },
    { "type": "Function", "name": "Validate", "code": "validate payload; build ctx" },
    { "type": "HTTP Request", "name": "GetFile", "config": { "url": "{{ $json.imageUrl || backendPresignUrl }}" } },
    { "type": "LLM Call", "name": "VisionAnalyze", "provider": "OpenAI", "model": "gpt-4o", "prompt": "IMAGE_ANALYSIS_PROMPT", "attachments": ["binary:image"] },
    { "type": "Function", "name": "NormalizeResult", "code": "ensure JSON {summary,action,confidence,tags,notes}" },
    { "type": "Postgres", "name": "Persist", "sql": "insert/update entries, tokens, cost" },
    { "type": "HTTP Request", "name": "Embed", "config": { "method": "POST", "url": "https://api/embeddings", "body": { "entryId": "{{ $json.entryId }}", "text": "{{ $json.summary }}" } } },
    { "type": "Notion", "name": "UpsertPage", "config": { "db": "NotionDBId", "props": { "Title": "{{title}}", "Summary": "{{summary}}", "Tags": "{{tags}}" } } },
    { "type": "IF", "name": "LowConfidence?", "rules": [{ "fact": "confidence", "operator": "lessThan", "value": 0.7 }] },
    { "type": "Slack", "name": "NotifyReview", "config": { "channel": "#review", "msg": "Needs review: {{entryId}}" } }
  ],
  "connections": {
    "Webhook->Validate": {},
    "Validate->GetFile": {},
    "GetFile->VisionAnalyze": {},
    "VisionAnalyze->NormalizeResult": {},
    "NormalizeResult->Persist": {},
    "Persist->Embed": {},
    "Persist->UpsertPage": {},
    "NormalizeResult->LowConfidence?": {},
    "LowConfidence? (true)->NotifyReview": {}
  }
}
```

Example webhook payload:

```json
{ "entryId": "uuid", "userId": "uuid", "imageUrl": "https://...", "title": "Receipt" }
```

### D.5 LLM Orchestration Logic

- Model policy: `summary` → OpenAI gpt-4o-mini / Gemini 1.5 Flash; `reasoning` → gpt-4o / Claude 3.5 Sonnet; fallback chain per route.
- Budgeting: per-request `maxUSD` and `maxTokens`; if exceeded, degrade to cheaper model or return cached.
- Caching: Redis key `llm:hash:<sha256(prompt+model+version)>` with 24h TTL.
- Prompt building: deterministic templates; include system guardrails; force JSON.

Prompt templates:

```text
[IMAGE-ANALYSIS]
System: You are an expert analyst. Return strict JSON.
User: Analyze the image and extract key info.
Output JSON fields: summary, action, confidence (0..1), tags[], notes.
Return only JSON.
```



`````text

[SUMMARY-ACTION]

System: Summarize user content and decide next action.

User: {{text}}

Return JSON: {"summary":"...","action":"route|wait|notify","confidence":0..1,"tags":[],"notes":"..."}

````
```text
[RAG-QUERY]
System: Answer using provided context. If unknown, say so.
User question: {{q}}
Context:
{{topKSnippets}}
JSON only: {"summary":"...","action":"answer|clarify","confidence":0..1,"tags":[],"notes":"citations: ..."}
````

### D.6 Vector Store Design

- Compute embeddings on processed text (summary + normalized fields), chunk by ~800 tokens with 100-token overlap.
- Schema: `embeddings(entry_id, chunk_id, content, embedding vector(1536), model)`.
- Query:
```sql
with q as (
  select '{{EMBEDDING}}'::vector as query
)
select e.entry_id, e.chunk_id, 1 - (e.embedding <=> q.query) as score, e.content
from embeddings e, q
order by e.embedding <=> q.query asc
limit 10;
`````

- Pruning: after 90 days, merge chunks into summary chunk, delete fine-grained chunks; retain one vector per entry.

### D.7 Human-in-the-Loop

- Items with `confidence < 0.7` or rules → `review = 'needs_review'`.
- Review UI lists items; reviewer approves/edits via `/entries/:id/review`.
- On edit: update `entries`, re-embed updated text, write `audits` row; Notion page updated.

### D.8 Rate-Limiting & Abuse Protection

- Redis keys:
        - Per-user route: `rl:u:{userId}:{route}:{yyyy-mm-dd}`
        - Per-IP: `rl:ip:{ip}:{route}:{minute}`
- Rules (MVP): 60 req/min per IP, 1000 actions/day per user; bursts via token bucket.
- Pseudo-code:
```ts
function allow(userId, ip, route) {
  bucketKey = `rl:bucket:${userId||ip}:${route}`;
  tokens = redis.get(bucketKey) || capacity;
  now = Date.now();
  tokens = min(capacity, tokens + (now-last)/refillRate);
  if (tokens < 1) return false;
  redis.set(bucketKey, tokens-1, 'EX', 60);
  return true;
}
```

- Add HMAC for webhooks, reCAPTCHA/turnstile for anonymous forms.

### D.9 Caching Strategy

- LLM results: 24h TTL; size-capped; checksum versioning.
- RAG answers: 10m TTL by query hash + user scope.
- Presigned URLs: 15m TTL.
- Notion pages: 1h TTL.
- Eviction: Redis volatile-lru; explicit delete on edits.

### D.10 Error Handling & Retry

- Network and LLM: exponential backoff (1s, 2s, 4s, jitter), max 3 attempts; mark job failed with last_error.
- Idempotency: `Idempotency-Key` header stored in `jobs` to dedupe.
- Dead-letter queue: failed jobs surfaced in `/admin/queue` and n8n error workflow.

## E. Developer-Level File Structures

### Next.js (app router)

```
apps/web/
  app/
    layout.tsx
    page.tsx
    (auth)/login/page.tsx
    dashboard/page.tsx
    review/page.tsx
    search/page.tsx
    api/health/route.ts
  components/
    UploadWidget.tsx
    SearchBox.tsx
    EntryCard.tsx
  lib/
    supabaseClient.ts
    api.ts
  styles/globals.css (Tailwind)
```

### React Native (Expo)

```
apps/mobile/
  app/
    _layout.tsx
    index.tsx
    upload.tsx
    search.tsx
    review.tsx
  components/
    ImagePicker.tsx
    EntryList.tsx
  lib/
    supabase.ts
    api.ts
```

### Express Backend

```
services/api/
  src/
    index.ts
    routes/
      uploads.ts
      entries.ts
      search.ts
      admin.ts
      usage.ts
      gdpr.ts
    controllers/
      uploadsController.ts
      entriesController.ts
      searchController.ts
    services/
      storageService.ts
      llmRouter.ts
      embeddingService.ts
      rateLimitService.ts
      notionService.ts
      usageService.ts
    workers/
      processEntryWorker.ts
    middlewares/
      auth.ts
      error.ts
      metrics.ts
    db/
      prisma/
        schema.prisma
      sql/
        migrations/
  Dockerfile
```

### n8n flows

```
flows/
  process-entry.json
  error-handler.json
```

### Docker Compose (local)

```
infra/
  docker-compose.yml
  minio/
  redis/
```

## F. CI/CD Workflows (GitHub Actions)

### PR Checks

```yaml
name: pr-checks
on: [pull_request]
jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: pnpm install --frozen-lockfile
      - run: pnpm -r lint
      - run: pnpm -r typecheck
      - run: pnpm -r test -- --ci
```

### Deploy Web to Vercel

```yaml
name: deploy-web
on:
  push:
    branches: [main]
    paths: ["apps/web/**"]
jobs:
  vercel:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          working-directory: apps/web
```

### Backend Docker → Cloud Run

```yaml
name: deploy-api
on:
  push:
    branches: [main]
    paths: ["services/api/**"]
jobs:
  build-push-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: google-github-actions/auth@v2
        with:
          credentials_json: ${{ secrets.GCP_SA_JSON }}
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: gcr.io
          username: _json_key
          password: ${{ secrets.GCP_SA_JSON }}
      - run: |
          IMAGE=gcr.io/${{ secrets.GCP_PROJECT }}/ai-api:${{ github.sha }}
          docker build -t $IMAGE services/api
          docker push $IMAGE
      - uses: google-github-actions/deploy-cloudrun@v2
        with:
          service: ai-api
          image: gcr.io/${{ secrets.GCP_PROJECT }}/ai-api:${{ github.sha }}
          region: us-central1
          flags: >-
            --allow-unauthenticated=false --min-instances=0 --max-instances=10
```

### n8n Deploy (Cloud Run) – similar to backend

### Expo Mobile

```yaml
name: build-mobile
on:
  push:
    branches: [main]
    paths: ["apps/mobile/**"]
jobs:
  expo-eas:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: expo/expo-github-action@v8
        with:
          eas-version: latest
          token: ${{ secrets.EXPO_TOKEN }}
      - run: eas build --platform android --non-interactive --auto-submit
```

Rollback:

- Keep previous Docker image tags and Vercel deployments; `gcloud run services update --image <prev>`.
- DB migrations: use `prisma migrate deploy`; on failure, `migrate resolve --applied` and roll forward with hotfix.

## G. Testing Strategy

- Unit: services (LLM router, embedding, rate limit) with Jest.
- Integration: Supertest for API; spin Redis container; point to test DB.
- E2E: Playwright for web flows (upload → process → review → search). Detox optional for RN.
- Mock LLM: DI interface; use recorded fixtures; environment flag `LLM_FAKE=1`.
- Load: k6 scripts for `/search`, `/entries`, target P95 < 600ms at 50 rps.

## H. Monitoring, Alerts, Runbooks

- Alerts (examples):
        - LLM error rate > 5% over 5 min → page.
        - Token spend > $50/day → notify + auto throttle to cheaper models.
        - Failed webhooks > 2% → inspect n8n logs; retry.
        - RAG latency P95 > 1s → check DB indexes, Redis, embeddings size.
        - Unauthorized 401/403 spike > 3x baseline → check auth issuer, rotate keys.
- Runbooks: include dashboards links, log queries, rollback steps, and feature flags to degrade.

## I. Cost Model (Estimates)

- LLM per 1000 actions (avg 1.5k in, 500 out tokens):
        - Mixed policy (70% mini, 30% strong): ~$3.00–$6.50/1k actions.
- Hosting (MVP monthly):
        - Vercel Pro: $20–$50
        - Cloud Run API (low traffic): $30–$80
        - n8n Cloud/Run: $20–$60
        - Supabase Pro (8GB): $25–$50
        - Redis (Upstash): $10–$30
        - Storage + egress: $10–$30
        - Sentry (Developer): $0–$29
        - Grafana Cloud (free/pro): $0–$49
        - Total MVP: ~$115–$378
- Early growth (100k actions/mo):
        - LLM: $300–$650
        - Cloud Run scaled: $150–$400
        - Supabase Pro+ read replica: $100–$300
        - Redis: $50–$150
        - Storage/bandwidth: $50–$150
        - Observability: $50–$150
        - Total: ~$700–$1,800

## J. Security Checklist

- Threats: account takeover, prompt injection, PII leakage, webhook abuse, supply chain.
- TLS enforced; HSTS; CSRF on web forms; strict CORS.
- Encryption: at rest (DB, S3 with SSE), in transit TLS1.2+.
- Secrets: GitHub Secrets + Cloud Run secrets; per-env keys; rotate quarterly; short-lived tokens.
- Key management: separate provider keys; scope by service; no keys in client.
- Consent & GDPR: explicit consent UI; export/delete endpoints; retention policies.
- Audit logs for sensitive actions; admin IP allowlist and MFA.
- Pen test: Week 10–11; fix criticals before v1.

## K. Operational Scaling Plan

- Bottlenecks: DB reads (similarity), LLM throughput, n8n concurrency, storage bandwidth.
- Scale: add read replicas, pgbouncer; Redis cluster; batch embeddings; async pipelines.
- Sharding: not needed early; later shard by tenant/user for embeddings.
- Cost levers: summarize & compress context, cache aggressively, batch LLM calls, cheaper models off-peak.
- Autoscaling: Cloud Run min=0 max=50; queue length-based scaling for workers; n8n concurrency tuned.

## L. 12-Week Roadmap (Week-by-Week)

- Week 1: Repos, Compose, Supabase, Redis, MinIO, n8n up; auth wired.
- Week 2: Upload presign, Create Entry, n8n minimal process, DB tables.
- Week 3: Embeddings + search endpoint; web/mobile search UIs.
- Week 4: Review flow, usage metrics, Sentry/metrics.
- Week 5: LLM router, cache, cost guards.
- Week 6: Mobile polish, notifications, review UX.
- Week 7: GDPR export/delete, audits, admin IP allowlist.
- Week 8: Retries, idempotency, spend alerts.
- Week 9: Performance tuning, pgbouncer, read replica.
- Week 10: Grafana dashboards + alerts; docs/runbooks.
- Week 11: Pen test + fixes; WAF/CDN.
- Week 12: Launch, rollback drills, migration safety.

---

Immediate Checklist (Do These Now)

1. Create Vercel project and connect GitHub repo (for `apps/web`).
2. Provision Supabase project; enable pgvector; set JWT keys and redirect URLs.
3. Set up Redis (Upstash/Redis Cloud) and create connection URL.
4. Choose storage: Supabase Storage or S3; create bucket(s) and keys.
5. Obtain LLM API keys (OpenAI, Anthropic, Google) and set quotas/limits.
6. Create Cloud Run services (api, n8n) or Render services; set env secrets.
7. Configure Sentry projects (web, mobile, api) and get DSNs.
8. Add GitHub Secrets for CI/CD (Vercel, GCP/Render, Expo, Supabase, Redis, S3).