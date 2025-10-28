# AI Services API

Express backend for AI orchestration, storage, and RAG queries.

## Features

- Multi-model LLM orchestration (OpenAI, Anthropic, Google) with fallback
- Vector embeddings and similarity search (pgvector)
- S3-compatible storage with presigned URLs
- Redis caching and rate limiting
- Supabase Auth integration
- n8n workflow triggers
- GDPR compliance endpoints
- Prometheus metrics

## Setup

1. Install dependencies:
```bash
pnpm install
```

2. Copy environment file:
```bash
cp .env.example .env
# Edit .env with your credentials
```

3. Set up Supabase database:
- Run `src/db/sql/001_init.sql` in Supabase SQL Editor
- Run `src/db/sql/002_policies.sql` for RLS policies
- Optionally run `src/db/sql/003_seed.sql` for test data

4. Start local infrastructure (from project root):
```bash
cd ../../infra
docker compose up -d
```

5. Run development server:
```bash
pnpm dev
```

The API will be available at http://localhost:3001

## API Endpoints

### Public
- `GET /api/health` - Health check

### Authenticated (requires Bearer token)
- `POST /api/uploads/presign` - Get presigned URL for upload
- `POST /api/entries` - Create entry
- `GET /api/entries` - List entries
- `GET /api/entries/:id` - Get single entry
- `POST /api/entries/:id/process` - Trigger processing
- `POST /api/entries/:id/review` - Review/approve entry
- `GET /api/search?q=...` - Vector similarity search
- `GET /api/usage/me` - Get usage stats
- `GET /api/users/me/export` - Export user data (GDPR)
- `DELETE /api/users/me` - Delete user (GDPR)

### Webhook (requires X-Api-Key header)
- `POST /api/entries/webhook` - Create entry via webhook

### Admin (requires admin role)
- `GET /api/admin/metrics` - System metrics
- `GET /api/admin/queue` - Job queue stats
- `POST /api/admin/jobs/:id/retry` - Retry failed job

## Project Structure

```
src/
  index.ts                 # Express app entry point
  lib/                     # Shared utilities
    logger.ts
    sentry.ts
    supabase.ts
    redis.ts
    s3.ts
  middlewares/             # Express middlewares
    auth.ts
    error.ts
    notFound.ts
  routes/                  # Route handlers
    health.ts
    uploads.ts
    entries.ts
    search.ts
    usage.ts
    admin.ts
    gdpr.ts
  controllers/             # Business logic
    entriesController.ts
    searchController.ts
    usageController.ts
    adminController.ts
    gdprController.ts
  services/                # Core services
    llmRouter.ts
    embeddingService.ts
    n8nService.ts
    auditService.ts
  db/sql/                  # Database migrations
    001_init.sql
    002_policies.sql
    003_seed.sql
```

## Testing

```bash
# Unit tests
pnpm test

# Integration tests (requires DB)
pnpm test:integration

# Load tests
pnpm test:load
```

## Deployment

### Build Docker image

```bash
docker build -t ai-api:latest .
```

### Deploy to Cloud Run

```bash
gcloud run deploy ai-api \
  --image gcr.io/PROJECT/ai-api:TAG \
  --region us-central1 \
  --allow-unauthenticated=false
```

See GitHub Actions workflow in `.github/workflows/deploy-api.yml`

## Environment Variables

See `.env.example` for all required variables.

## License

Private - All Rights Reserved

