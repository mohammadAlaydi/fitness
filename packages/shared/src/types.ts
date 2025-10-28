import { z } from 'zod';

// ============================================================================
// Enums
// ============================================================================

export const EntryStatus = z.enum(['pending', 'processing', 'ready', 'error']);
export type EntryStatus = z.infer<typeof EntryStatus>;

export const ReviewState = z.enum(['auto', 'needs_review', 'approved', 'rejected']);
export type ReviewState = z.infer<typeof ReviewState>;

export const JobStatus = z.enum(['queued', 'running', 'failed', 'succeeded']);
export type JobStatus = z.infer<typeof JobStatus>;

export const AuditAction = z.enum([
  'create',
  'process',
  'review_approve',
  'review_edit',
  'delete',
  'gdpr_export',
]);
export type AuditAction = z.infer<typeof AuditAction>;

export const AIProvider = z.enum(['openai', 'anthropic', 'google']);
export type AIProvider = z.infer<typeof AIProvider>;

export const Source = z.enum(['web', 'mobile', 'api', 'partner']);
export type Source = z.infer<typeof Source>;

// ============================================================================
// AI Response Schema
// ============================================================================

export const AIResponseSchema = z.object({
  summary: z.string(),
  action: z.string(),
  confidence: z.number().min(0).max(1),
  tags: z.array(z.string()),
  notes: z.string(),
});
export type AIResponse = z.infer<typeof AIResponseSchema>;

// ============================================================================
// API Request/Response Types
// ============================================================================

// Upload presign
export const PresignRequestSchema = z.object({
  filename: z.string(),
  contentType: z.string(),
  checksum: z.string().optional(),
});
export type PresignRequest = z.infer<typeof PresignRequestSchema>;

export const PresignResponseSchema = z.object({
  uploadUrl: z.string(),
  key: z.string(),
  publicUrl: z.string(),
  expiresInSec: z.number(),
});
export type PresignResponse = z.infer<typeof PresignResponseSchema>;

// Create entry
export const CreateEntryRequestSchema = z.object({
  title: z.string().optional(),
  text: z.string().optional(),
  imageKey: z.string().optional(),
  source: Source,
  metadata: z.record(z.unknown()).optional(),
  notionSync: z.boolean().optional(),
  provider: AIProvider.optional(),
  model: z.string().optional(),
});
export type CreateEntryRequest = z.infer<typeof CreateEntryRequestSchema>;

export const CreateEntryResponseSchema = z.object({
  id: z.string().uuid(),
  status: EntryStatus,
  createdAt: z.string(),
  result: AIResponseSchema.optional(),
  costUsd: z.number().optional(),
  tokens: z
    .object({
      prompt: z.number(),
      completion: z.number(),
    })
    .optional(),
});
export type CreateEntryResponse = z.infer<typeof CreateEntryResponseSchema>;

// Webhook entry
export const WebhookEntryRequestSchema = z.object({
  externalId: z.string().optional(),
  title: z.string().optional(),
  text: z.string().optional(),
  imageUrl: z.string().url().optional(),
  source: z.string(),
});
export type WebhookEntryRequest = z.infer<typeof WebhookEntryRequestSchema>;

// Process entry
export const ProcessEntryRequestSchema = z.object({
  force: z.boolean().optional(),
});
export type ProcessEntryRequest = z.infer<typeof ProcessEntryRequestSchema>;

export const ProcessEntryResponseSchema = z.object({
  jobId: z.string().uuid(),
  status: JobStatus,
});
export type ProcessEntryResponse = z.infer<typeof ProcessEntryResponseSchema>;

// Review entry
export const ReviewEntryRequestSchema = z.object({
  approved: z.boolean(),
  edits: z
    .object({
      title: z.string().optional(),
      text: z.string().optional(),
      tags: z.array(z.string()).optional(),
    })
    .optional(),
});
export type ReviewEntryRequest = z.infer<typeof ReviewEntryRequestSchema>;

export const ReviewEntryResponseSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['approved', 'changes_requested']),
  reembedded: z.boolean(),
});
export type ReviewEntryResponse = z.infer<typeof ReviewEntryResponseSchema>;

// Search
export const SearchRequestSchema = z.object({
  q: z.string(),
  k: z.number().int().positive().optional(),
  filters: z.record(z.unknown()).optional(),
});
export type SearchRequest = z.infer<typeof SearchRequestSchema>;

export const SearchResultSchema = z.object({
  entryId: z.string().uuid(),
  score: z.number(),
  summary: z.string(),
  tags: z.array(z.string()),
  snippets: z.array(z.string()),
});
export type SearchResult = z.infer<typeof SearchResultSchema>;

export const SearchResponseSchema = z.object({
  results: z.array(SearchResultSchema),
  answer: z
    .object({
      summary: z.string(),
      confidence: z.number(),
    })
    .optional(),
});
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

// Usage
export const UsageResponseSchema = z.object({
  period: z.string(),
  actions: z.number(),
  tokens: z.object({
    prompt: z.number(),
    completion: z.number(),
  }),
  costUsd: z.number(),
});
export type UsageResponse = z.infer<typeof UsageResponseSchema>;

// Admin metrics
export const AdminMetricsSchema = z.object({
  uptime: z.number(),
  memory: z.object({
    used: z.number(),
    total: z.number(),
  }),
  requests: z.object({
    total: z.number(),
    success: z.number(),
    error: z.number(),
  }),
});
export type AdminMetrics = z.infer<typeof AdminMetricsSchema>;

export const QueueStatsSchema = z.object({
  queued: z.number(),
  inFlight: z.number(),
  failed: z.number(),
});
export type QueueStats = z.infer<typeof QueueStatsSchema>;

// ============================================================================
// Database Models
// ============================================================================

export interface UserProfile {
  user_id: string;
  role: string;
  created_at: string;
}

export interface Entry {
  id: string;
  user_id: string;
  source: string;
  status: EntryStatus;
  review: ReviewState;
  title?: string;
  body?: string;
  image_key?: string;
  model?: string;
  tokens_prompt: number;
  tokens_completion: number;
  cost_usd: number;
  metadata: Record<string, unknown>;
  processed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Embedding {
  id: number;
  entry_id: string;
  chunk_id: number;
  content: string;
  embedding: number[];
  model: string;
  created_at: string;
}

export interface Audit {
  id: number;
  actor_user_id?: string;
  entry_id?: string;
  action: AuditAction;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ip?: string;
  user_agent?: string;
  created_at: string;
}

export interface Job {
  id: string;
  type: string;
  status: JobStatus;
  attempts: number;
  last_error?: string;
  payload: Record<string, unknown>;
  scheduled_for?: string;
  created_at: string;
  updated_at: string;
}

export interface ApiKey {
  id: string;
  user_id?: string;
  token_hash: string;
  scopes: string[];
  last_used_at?: string;
  created_at: string;
}

export interface UsageDaily {
  user_id: string;
  day: string;
  actions: number;
  tokens_prompt: number;
  tokens_completion: number;
  cost_usd: number;
}

