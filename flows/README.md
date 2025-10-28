# n8n Workflow Definitions

JSON exports of n8n workflows for the AI Services Platform.

## Workflows

### process-entry.json
Main workflow triggered when a new entry is created. Handles:
- Webhook trigger from API
- Notion page creation/update
- Confidence check for human review
- Slack notifications for low-confidence items
- API callback with status

## Setup

### Option 1: Self-hosted n8n

1. Import workflow into n8n:
```bash
# Via UI: Settings → Workflows → Import from File
# Or via API:
curl -X POST http://localhost:5678/api/v1/workflows \
  -H "Content-Type: application/json" \
  -d @process-entry.json
```

2. Configure credentials:
- Notion API (integration token)
- Slack API (bot token)

3. Set environment variables:
- `NOTION_DATABASE_ID`: Your Notion database ID
- `API_URL`: Backend API URL
- `N8N_WEBHOOK_SECRET`: Shared secret for callbacks
- `WEB_URL`: Frontend URL for review links

### Option 2: n8n.cloud

1. Create account at n8n.cloud
2. Import workflow via UI
3. Configure credentials and env vars
4. Copy webhook URL to `N8N_WEBHOOK_URL` in backend .env

## Testing

Trigger the webhook manually:
```bash
curl -X POST https://your-n8n.com/webhook/entry-created \
  -H "Content-Type: application/json" \
  -d '{
    "entryId": "uuid",
    "userId": "uuid",
    "title": "Test Entry",
    "summary": "This is a test",
    "tags": ["test"],
    "confidence": 0.85
  }'
```

## Monitoring

- n8n logs: Check workflow executions in n8n UI
- Failed executions: Review error logs and retry if needed
- Webhook endpoint: Test via `/webhook-test` in n8n

## Production Checklist

- [ ] Set up error workflow for failed executions
- [ ] Configure retry logic (n8n built-in)
- [ ] Set up monitoring/alerts for webhook failures
- [ ] Rotate webhook secrets regularly
- [ ] Back up workflow definitions

