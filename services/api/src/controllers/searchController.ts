/**
 * Search/RAG controller
 */

import { SearchRequest, SearchResponse } from '@ai-platform/shared';
import { supabase } from '../lib/supabase.js';
import { logger } from '../lib/logger.js';
import { cacheGet, cacheSet } from '../lib/redis.js';
import { generateEmbedding } from '../services/embeddingService.js';
import { simpleHash } from '@ai-platform/shared';

/**
 * Vector similarity search with optional RAG answer
 */
export async function search(userId: string, req: SearchRequest): Promise<SearchResponse> {
  const k = req.k || 10;
  const cacheKey = `search:${userId}:${simpleHash(req.q)}:${k}`;

  // Check cache
  const cached = await cacheGet<SearchResponse>(cacheKey);
  if (cached) {
    logger.debug({ userId, q: req.q }, 'Search cache hit');
    return cached;
  }

  logger.info({ userId, q: req.q, k }, 'Performing search');

  // Generate embedding for query
  const queryEmbedding = await generateEmbedding(req.q);

  // Vector similarity search (cosine distance)
  // Note: Supabase doesn't expose pgvector directly via JS client, use RPC
  const { data: results, error } = await supabase.rpc('search_embeddings', {
    query_embedding: queryEmbedding,
    match_threshold: 0.5,
    match_count: k,
    filter_user_id: userId,
  });

  if (error) {
    logger.error({ error }, 'Search query failed');
    throw new Error('Search failed');
  }

  // Map results
  const searchResults = (results || []).map((r: any) => ({
    entryId: r.entry_id,
    score: r.score,
    summary: r.content,
    tags: r.tags || [],
    snippets: [r.content.slice(0, 200)],
  }));

  // Optional: Generate RAG answer from top results
  // For MVP, skip LLM answer to save cost; just return results
  const response: SearchResponse = {
    results: searchResults,
  };

  // Cache for 10 minutes
  await cacheSet(cacheKey, response, 600);

  return response;
}

