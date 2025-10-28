# AI Services Platform - Architecture Documentation

## System Overview

```
┌─────────────────┐     ┌─────────────────┐
│   Next.js Web   │     │  React Native   │
│   (Vercel)      │     │     (Expo)      │
└────────┬────────┘     └────────┬────────┘
         │                       │
         └───────────┬───────────┘
                     │ HTTPS + JWT
         ┌───────────▼──────────────┐
         │   Express API Backend    │
         │   (Cloud Run/Render)     │
         └───┬──────────────┬───────┘
             │              │
    ┌────────▼───┐     ┌───▼────────┐
    │  Supabase  │     │   Redis    │
    │ Auth + DB  │     │   Cache    │
    │ + pgvector │     │  + Limits  │
    └────────────┘     └────────────┘
             │
    ┌────────▼──────────┐
    │  S3 Storage       │
    │  (Supabase/AWS)   │
    └───────────────────┘
             │
    ┌────────▼──────────┐
    │     n8n           │
    │  Workflows        │
    │  (Notion, Slack)  │
    └───────────────────┘
             │
    ┌────────▼──────────┐
    │   LLM Providers   │
    │ OpenAI/Anthropic  │
    │   /Google         │
    └───────────────────┘
```

## Component Details

### Frontend Layer

#### Next.js Web App
- **Purpose**: Primary web interface
- **Technology**: Next.js 16 App Router, React 19, Tailwind CSS
- **Hosting**: Vercel (serverless)
- **Features**:
  - Server-side auth with Supabase SSR
  - API integration via fetch wrapper
  - Responsive design
  - Magic link authentication

#### React Native Mobile (Future)
- **Purpose**: Native mobile experience
- **Technology**: Expo, React Native
- **Features**: Same API endpoints as web

### Backend Layer

#### Express API
- **Purpose**: Core business logic and orchestration
- **Technology**: Node.js 20, Express, TypeScript
- **Hosting**: Cloud Run (containerized, autoscaling)
- **Responsibilities**:
  - Authentication validation
  - LLM orchestration with fallback
  - Vector embedding generation
  - Rate limiting & caching
  - GDPR compliance endpoints
  - Admin metrics

**Key Services**:
- `llmRouter`: Multi-provider LLM calls with cost control
- `embeddingService`: Generate and store vector embeddings
- `n8nService`: Trigger n8n workflows
- `auditService`: Compliance audit logs

### Data Layer

#### Supabase
- **Purpose**: Primary database, auth, and storage
- **Components**:
  - **Postgres 16**: Relational data
  - **pgvector**: Vector similarity search
  - **Auth**: JWT-based authentication
  - **Storage**: S3-compatible object storage
  - **RLS**: Row-level security policies

**Tables**:
- `user_profiles`: User metadata and roles
- `entries`: Main content table
- `ai_responses`: LLM output storage
- `embeddings`: Vector embeddings (1536-dim)
- `audits`: Compliance audit log
- `usage_daily`: Token/cost aggregation
- `jobs`: Async job queue
- `api_keys`: Webhook authentication

#### Redis
- **Purpose**: Caching and rate limiting
- **Hosting**: Upstash or Redis Cloud (managed)
- **Usage**:
  - LLM response cache (24h TTL)
  - Search result cache (10m TTL)
  - Rate limit buckets (token bucket algorithm)
  - Session data

### Orchestration Layer

#### n8n Workflows
- **Purpose**: Automate integrations and notifications
- **Hosting**: n8n.cloud or self-hosted
- **Workflows**:
  - `process-entry`: Notion sync, confidence check, Slack alerts
  - Future: Scheduled syncs, error handlers

### External Services

#### LLM Providers
- **OpenAI**: GPT-4o, GPT-4o-mini, text-embedding-3-small
- **Anthropic**: Claude 3.5 Sonnet (fallback)
- **Google**: Gemini 1.5 (fallback)

**Fallback Chain**: Primary → Fallback 1 → Fallback 2 → Error

#### Integrations
- **Notion**: Knowledge base sync
- **Slack**: Review notifications
- **Sentry**: Error tracking
- **Prometheus/Grafana**: Metrics (production)

## Data Flow Examples

### 1. Create Entry Flow

```
User (Web) 
  → POST /api/entries { title, text }
  → API creates entry in DB (status: processing)
  → API calls LLM for analysis
  → LLM returns { summary, tags, confidence }
  → API stores response + embeddings
  → If notionSync: trigger n8n webhook
  → n8n creates Notion page
  → n8n checks confidence
  → If low: post to Slack
  → n8n calls back API with status
  → API returns result to user
```

### 2. Search Flow

```
User (Web)
  → GET /api/search?q=meeting notes
  → API checks Redis cache
  → If miss: generate query embedding
  → Query pgvector for top-k similar
  → Format results
  → Cache for 10 minutes
  → Return to user
```

### 3. Review Flow

```
User (Web)
  → POST /api/entries/:id/review { approved, edits }
  → API validates ownership
  → Update entry status
  → If edits: re-embed content
  → Log audit event
  → Return updated entry
```

## Security Architecture

### Authentication
- **Web/Mobile**: Supabase JWT via magic link
- **API**: Bearer token validation against Supabase
- **Webhooks**: X-Api-Key header with hashed tokens
- **Admin**: Role-based access control via RLS

### Data Protection
- **Encryption at rest**: Supabase/S3 default encryption
- **Encryption in transit**: TLS 1.2+ everywhere
- **RLS policies**: User-scoped data access
- **Audit logs**: All sensitive actions logged

### Rate Limiting
- **Per-user**: 1000 actions/day
- **Per-IP**: 60 requests/minute
- **Burst handling**: Token bucket algorithm

## Scaling Strategy

### Horizontal Scaling
- **API**: Stateless containers, scale via Cloud Run
- **Workers**: Background job consumers (future)
- **n8n**: Increase concurrency or multiple instances

### Vertical Scaling
- **Database**: Supabase Pro with read replicas
- **Redis**: Cluster mode for high throughput
- **Storage**: S3 auto-scales

### Performance Optimization
- **Caching**: Redis for LLM responses and queries
- **Indexes**: DB indexes on common queries
- **Connection pooling**: pgBouncer for Postgres
- **CDN**: Vercel Edge Network for static assets

## Cost Estimation

### MVP (1,000 actions/month)
- Vercel: $20
- Supabase: $25
- Redis: $10
- LLM: $10-20
- Storage: $5
- **Total: ~$70/month**

### Early Growth (10,000 actions/month)
- Vercel: $20
- Supabase: $50
- Redis: $30
- Cloud Run: $30
- LLM: $100-200
- Storage: $20
- **Total: ~$250-350/month**

### Scale (100,000 actions/month)
- Vercel: $50
- Supabase Pro: $100
- Redis: $100
- Cloud Run: $200
- LLM: $1,000-2,000
- Storage: $100
- Monitoring: $50
- **Total: ~$1,600-2,600/month**

## Monitoring & Observability

### Error Tracking
- **Sentry**: Client + server errors
- **Alerts**: Critical errors, high error rate

### Metrics
- **Prometheus**: API metrics (requests, latency, tokens)
- **Grafana**: Dashboards and alerts
- **Key metrics**:
  - Request rate & latency (P50, P95, P99)
  - LLM token usage & cost
  - Cache hit rate
  - Error rate by endpoint

### Logs
- **Pino**: Structured JSON logs
- **Loki** (production): Centralized log aggregation
- **Log levels**: error, warn, info, debug

### Alerts
- LLM error rate > 5%
- Token spend > $50/day
- Webhook failure rate > 2%
- RAG latency P95 > 1s
- 401/403 spike (> 3x baseline)

## Deployment Architecture

### Development
- Local: Docker Compose for Redis, MinIO, n8n, Postgres
- Supabase: Cloud for auth
- Hot reload: Next.js + tsx watch

### Staging
- Vercel preview deployments
- Separate Supabase project
- Cloud Run staging service

### Production
- Vercel production
- Supabase production project
- Cloud Run with min instances
- GitHub Actions CI/CD
- Blue/green deployments via Cloud Run revisions

## Disaster Recovery

### Backup Strategy
- **Database**: Supabase automated daily backups
- **Storage**: S3 versioning enabled
- **Workflows**: n8n JSON exports in git

### Recovery Plan
- **RTO**: 1 hour (Recovery Time Objective)
- **RPO**: 1 hour (Recovery Point Objective)
- **Process**:
  1. Restore DB from Supabase backup
  2. Redeploy services via GitHub Actions
  3. Verify health endpoints
  4. Check recent data integrity

## Future Enhancements

### Phase 2 (Weeks 5-8)
- React Native mobile app
- Push notifications
- Advanced LLM routing
- Cost dashboards

### Phase 3 (Weeks 9-12)
- Read replicas for scale
- Advanced observability
- Multi-tenant isolation
- Team collaboration features

## References

- [Plan](ai.plan.md): Full 12-week roadmap
- [Setup Guide](SETUP.md): Step-by-step setup
- [API README](services/api/README.md): API documentation
- [n8n Workflows](flows/README.md): Workflow details

