# AI Services Platform - Setup Guide

Complete step-by-step guide to set up the AI Services Platform from scratch.

## Prerequisites

- Node.js 20+ and pnpm 9+
- Docker & Docker Compose
- Git
- Accounts:
  - Supabase (free tier OK)
  - Vercel (hobby tier OK)
  - Upstash Redis or Redis Cloud (free tier)
  - OpenAI API key
  - (Optional) Google Cloud Platform for Cloud Run
  - (Optional) Anthropic, Google AI API keys

## Step 1: Clone and Install

```bash
git clone <your-repo>
cd fitness
pnpm install
```

## Step 2: Supabase Setup

1. Create a new project at https://app.supabase.com

2. Go to Project Settings → API:
   - Copy `Project URL` → `SUPABASE_URL`
   - Copy `anon public` key → `SUPABASE_ANON_KEY`
   - Copy `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`

3. Go to Project Settings → Database:
   - Copy connection string → `DATABASE_URL`

4. Run SQL migrations:
   - Go to SQL Editor
   - Copy and run `services/api/src/db/sql/001_init.sql`
   - Copy and run `services/api/src/db/sql/002_policies.sql`
   - (Optional) Run `services/api/src/db/sql/003_seed.sql`

5. Enable pgvector extension (should be done by migration):
   - SQL Editor → run `create extension if not exists vector;`

6. Configure Auth:
   - Go to Authentication → Providers
   - Enable Email provider
   - Set site URL to your Vercel domain (or localhost for dev)
   - Add redirect URLs:
     - `http://localhost:3000/auth/callback`
     - `https://your-domain.vercel.app/auth/callback`

## Step 3: Redis Setup

### Option A: Upstash (Recommended for MVP)

1. Create account at https://upstash.com
2. Create Redis database
3. Copy connection string → `REDIS_URL`

### Option B: Local (Development Only)

```bash
cd infra
docker compose up -d redis
# Use: redis://localhost:6379
```

## Step 4: S3 Storage Setup

### Option A: Supabase Storage (Recommended for MVP)

1. In Supabase dashboard → Storage
2. Create buckets: `uploads`, `processed`, `thumbnails`
3. Set public access for uploads bucket (optional)
4. Set env vars:
   - `S3_ENDPOINT=https://YOUR_PROJECT.supabase.co/storage/v1`
   - `S3_BUCKET_UPLOADS=uploads`
   - Get access keys from Project Settings → API

### Option B: AWS S3

1. Create S3 bucket
2. Create IAM user with S3 permissions
3. Set env vars with AWS credentials

### Option C: Local MinIO (Development Only)

```bash
cd infra
docker compose up -d minio minio-setup
# Access console: http://localhost:9001 (minioadmin / minioadmin)
```

## Step 5: LLM API Keys

1. OpenAI:
   - Get API key from https://platform.openai.com/api-keys
   - Set `OPENAI_API_KEY=sk-...`

2. (Optional) Anthropic:
   - Get key from https://console.anthropic.com
   - Set `ANTHROPIC_API_KEY=sk-ant-...`

3. (Optional) Google AI:
   - Get key from https://makersuite.google.com/app/apikey
   - Set `GOOGLE_GENERATIVE_AI_API_KEY=...`

## Step 6: n8n Setup

### Option A: n8n.cloud (Easiest)

1. Create account at https://n8n.cloud
2. Create new workflow
3. Import `flows/process-entry.json`
4. Configure credentials (Notion, Slack)
5. Activate workflow
6. Copy webhook URL → `N8N_WEBHOOK_URL`

### Option B: Self-hosted

```bash
cd infra
docker compose up -d n8n
# Access: http://localhost:5678 (admin / admin123)
```

Import workflow and configure credentials.

## Step 7: Environment Variables

### Backend API (`services/api/.env`)

```bash
cp services/api/.env.example services/api/.env
# Edit services/api/.env with your values
```

### Next.js Web (`apps/web/.env.local`)

```bash
cp apps/web/.env.local.example apps/web/.env.local
# Edit apps/web/.env.local with your values
```

### Root (`.env.local`)

```bash
cp .env.example .env.local
# Edit .env.local with global values
```

## Step 8: Run Locally

### Terminal 1: Infrastructure
```bash
cd infra
docker compose up
```

### Terminal 2: API Backend
```bash
cd services/api
pnpm dev
# Runs on http://localhost:3001
```

### Terminal 3: Next.js Web
```bash
cd apps/web
pnpm dev
# Runs on http://localhost:3000
```

### Test Health Endpoints

```bash
# API health
curl http://localhost:3001/api/health

# Should return: {"ok":true, ...}
```

## Step 9: Create Test User

1. Go to http://localhost:3000/login
2. Enter your email
3. Check email for magic link
4. Click link to sign in
5. You'll be redirected to /dashboard

## Step 10: Sentry Setup (Optional)

1. Create account at https://sentry.io
2. Create projects: `ai-web`, `ai-api`, `ai-mobile`
3. Copy DSN values
4. Set `SENTRY_DSN` in each service

## Step 11: Deploy to Production

### Vercel (Web)

1. Connect repo to Vercel
2. Set environment variables in Vercel dashboard
3. Deploy automatically on push to `main`

### Cloud Run (API)

1. Enable Cloud Run API in GCP
2. Create service account with Cloud Run permissions
3. Add secrets to GitHub Actions
4. Push to `main` branch triggers deployment

See `.github/workflows/` for CI/CD details.

## Step 12: Post-Deployment Checklist

- [ ] Test auth flow (magic link email)
- [ ] Test entry creation
- [ ] Test search
- [ ] Verify n8n workflow triggers
- [ ] Check Sentry for errors
- [ ] Monitor usage in Supabase dashboard
- [ ] Set up billing alerts (OpenAI, Supabase, etc.)

## Troubleshooting

### "Missing Supabase environment variables"
- Check `.env` files are in correct locations
- Ensure `NEXT_PUBLIC_*` vars are set for Next.js

### "Redis connection failed"
- Check `REDIS_URL` format: `redis://user:pass@host:port`
- For Upstash, use the provided connection string

### "pgvector extension not found"
- Run `create extension if not exists vector;` in Supabase SQL Editor

### "n8n webhook not triggering"
- Check `N8N_WEBHOOK_URL` is correct
- Verify webhook is activated in n8n
- Check n8n execution logs

### "LLM calls failing"
- Verify API keys are correct
- Check billing/quota limits
- Review API service logs

## Next Steps

- Read [README.md](README.md) for project overview
- Check [ai.plan.md](.cursor/plans/ai-7be2a73c.plan.md) for full roadmap
- Review API docs in [services/api/README.md](services/api/README.md)
- Explore n8n workflows in [flows/README.md](flows/README.md)

## Support

For issues or questions, check:
- GitHub Issues
- Project documentation
- Supabase docs: https://supabase.com/docs
- n8n docs: https://docs.n8n.io

