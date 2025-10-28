/**
 * Embedding generation and vector storage
 */

import OpenAI from 'openai';
import { supabase } from '../lib/supabase.js';
import { logger } from '../lib/logger.js';
import { chunkText } from '@ai-platform/shared';

const EMBEDDING_MODEL = 'text-embedding-3-small';
const EMBEDDING_DIM = 1536;

/**
 * Generate embedding for a single text (no chunking)
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Missing OPENAI_API_KEY');

  const client = new OpenAI({ apiKey });

  const response = await client.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text,
  });

  const embedding = response.data[0]?.embedding;
  if (!embedding || embedding.length !== EMBEDDING_DIM) {
    throw new Error('Invalid embedding response');
  }

  return embedding;
}

/**
 * Embed text and store in database (with chunking)
 */
export async function embedAndStore(
  userId: string,
  entryId: string,
  text: string
): Promise<void> {
  logger.info({ userId, entryId }, 'Generating embeddings');

  // Delete old embeddings for this entry
  await supabase.from('embeddings').delete().eq('entry_id', entryId);

  // Chunk text (800 tokens ~ 3200 chars, 100 token overlap)
  const chunks = chunkText(text, 800, 100);

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const embedding = await generateEmbedding(chunk);

    await supabase.from('embeddings').insert({
      user_id: userId,
      entry_id: entryId,
      chunk_id: i,
      content: chunk,
      embedding: JSON.stringify(embedding), // pgvector expects array or string
      model: EMBEDDING_MODEL,
    });

    logger.debug({ entryId, chunkId: i }, 'Embedding stored');
  }

  logger.info({ entryId, chunks: chunks.length }, 'All embeddings stored');
}

