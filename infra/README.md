# Infrastructure

Local development infrastructure with Docker Compose.

## Services

- **Redis** (port 6379): Cache and rate limiting
- **MinIO** (ports 9000, 9001): S3-compatible storage
- **n8n** (port 5678): Workflow automation
- **Postgres** (port 5432): Local database with pgvector

## Usage

Start all services:
```bash
docker compose up -d
```

Stop all services:
```bash
docker compose down
```

View logs:
```bash
docker compose logs -f
```

## Access URLs

- MinIO Console: http://localhost:9001 (minioadmin / minioadmin)
- n8n: http://localhost:5678 (admin / admin123)
- Redis: localhost:6379
- Postgres: localhost:5432 (postgres / postgres)

## Notes

- For production, use managed services:
  - Supabase (Postgres + Auth + Storage)
  - Upstash or Redis Cloud (Redis)
  - n8n.cloud or Cloud Run (n8n)
- Local Postgres is optional; Supabase is recommended even for dev

