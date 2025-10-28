# AI Services Platform

Multi-tenant AI services platform with Next.js web app, React Native mobile app, Express backend, n8n workflows, and Supabase.

## Architecture

- **Frontend**: Next.js (Vercel) + React Native (Expo)
- **Backend**: Express API (Cloud Run/Render)
- **Database**: Supabase (Postgres + pgvector + Auth)
- **Cache**: Redis (Upstash)
- **Storage**: S3-compatible (Supabase Storage)
- **Orchestration**: n8n (workflows)
- **LLMs**: OpenAI, Anthropic, Google (multi-model with fallback)
- **Monitoring**: Sentry + Prometheus + Grafana

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- Docker & Docker Compose
- Supabase account
- Redis instance (Upstash)
- LLM API keys

### Setup

1. Clone and install dependencies:
```bash
pnpm install
```

2. Copy environment file and configure:
```bash
cp .env.example .env.local
# Edit .env.local with your credentials
```

3. Start local infrastructure (Redis, MinIO, n8n):
```bash
cd infra
docker compose up -d
```

4. Set up Supabase database:
```bash
# Run migrations in Supabase SQL Editor
# See services/api/src/db/sql/001_init.sql
```

5. Start development servers:
```bash
# Terminal 1: Next.js web
cd apps/web
pnpm dev

# Terminal 2: Express API
cd services/api
pnpm dev

# Terminal 3 (optional): Mobile
cd apps/mobile
pnpm dev
```

## Project Structure

```
.
├── apps/
│   ├── web/          # Next.js web app
│   └── mobile/       # React Native (Expo) app
├── services/
│   └── api/          # Express backend API
├── packages/
│   └── shared/       # Shared types and utilities
├── infra/
│   └── docker-compose.yml
└── flows/            # n8n workflow definitions
```

## Development Workflow

- **Week 1**: Monorepo setup, Docker Compose, Supabase, auth
- **Week 2**: Upload/presign, entries API, n8n processing
- **Week 3**: Embeddings, RAG search, UI
- **Week 4**: Review flow, usage tracking, metrics

See [ai.plan.md](.cursor/plans/ai-7be2a73c.plan.md) for full roadmap.

## Scripts

- `pnpm dev` - Start all dev servers
- `pnpm build` - Build all packages
- `pnpm lint` - Lint all packages
- `pnpm typecheck` - Type check all packages
- `pnpm test` - Run all tests

## Deployment

- **Web**: Auto-deploy to Vercel on push to `main`
- **API**: Docker build → Cloud Run via GitHub Actions
- **Mobile**: EAS build for iOS/Android

## Documentation

- [Architecture Plan](ai.plan.md)
- [API Endpoints](#) (see services/api/README.md)
- [Database Schema](#) (see services/api/src/db/sql/)

## License

Private - All Rights Reserved

