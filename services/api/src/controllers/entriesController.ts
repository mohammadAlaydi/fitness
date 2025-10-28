/**
 * Entries business logic
 */

import {
  CreateEntryRequest,
  CreateEntryResponse,
  ProcessEntryResponse,
  ReviewEntryRequest,
  ReviewEntryResponse,
  Entry,
} from '@ai-platform/shared';
import { supabase } from '../lib/supabase.js';
import { logger } from '../lib/logger.js';
import { runLLMAnalysis } from '../services/llmRouter.js';
import { embedAndStore } from '../services/embeddingService.js';
import { triggerN8nWorkflow } from '../services/n8nService.js';
import { recordAudit } from '../services/auditService.js';

/**
 * Create a new entry and optionally process it immediately
 */
export async function createEntry(
  userId: string,
  req: CreateEntryRequest
): Promise<CreateEntryResponse> {
  logger.info({ userId, req }, 'Creating entry');

  // Create entry in database
  const { data: entry, error } = await supabase
    .from('entries')
    .insert({
      user_id: userId,
      source: req.source,
      title: req.title,
      body: req.text,
      image_key: req.imageKey,
      status: 'processing',
      metadata: req.metadata || {},
    })
    .select()
    .single();

  if (error || !entry) {
    logger.error({ error }, 'Failed to create entry');
    throw new Error('Failed to create entry');
  }

  // Audit
  await recordAudit({
    actor_user_id: userId,
    entry_id: entry.id,
    action: 'create',
    after: entry,
  });

  // Process with LLM
  try {
    const inputText = [req.title, req.text].filter(Boolean).join('\n\n');
    
    const result = await runLLMAnalysis(inputText, {
      provider: req.provider,
      model: req.model,
    });

    // Update entry with results
    await supabase
      .from('entries')
      .update({
        status: 'ready',
        model: result.model,
        tokens_prompt: result.tokensPrompt,
        tokens_completion: result.tokensCompletion,
        cost_usd: result.costUsd,
        processed_at: new Date().toISOString(),
      })
      .eq('id', entry.id);

    // Store AI response
    await supabase.from('ai_responses').insert({
      request_id: entry.id,
      summary: result.json.summary,
      action: result.json.action,
      confidence: result.json.confidence,
      tags: result.json.tags,
      notes: result.json.notes,
      raw: result.json,
    });

    // Compute embeddings
    await embedAndStore(userId, entry.id, result.json.summary);

    // Trigger n8n if Notion sync requested
    if (req.notionSync) {
      await triggerN8nWorkflow({
        entryId: entry.id,
        userId,
        title: req.title || 'Untitled',
        summary: result.json.summary,
        tags: result.json.tags,
      });
    }

    // Audit process
    await recordAudit({
      actor_user_id: userId,
      entry_id: entry.id,
      action: 'process',
    });

    return {
      id: entry.id,
      status: 'ready',
      createdAt: entry.created_at,
      result: result.json,
      costUsd: result.costUsd,
      tokens: {
        prompt: result.tokensPrompt,
        completion: result.tokensCompletion,
      },
    };
  } catch (err) {
    logger.error({ err, entryId: entry.id }, 'Processing error');

    // Mark as error
    await supabase
      .from('entries')
      .update({ status: 'error' })
      .eq('id', entry.id);

    throw err;
  }
}

/**
 * Trigger processing for an existing entry
 */
export async function processEntry(
  entryId: string,
  userId: string,
  force: boolean
): Promise<ProcessEntryResponse> {
  // Check ownership
  const { data: entry } = await supabase
    .from('entries')
    .select('*')
    .eq('id', entryId)
    .eq('user_id', userId)
    .single();

  if (!entry) {
    throw new Error('Entry not found');
  }

  if (entry.status === 'processing' && !force) {
    throw new Error('Entry is already processing');
  }

  // Create job for background processing
  const { data: job } = await supabase
    .from('jobs')
    .insert({
      type: 'process_entry',
      status: 'queued',
      payload: { entryId, userId },
    })
    .select()
    .single();

  return {
    jobId: job!.id,
    status: 'queued',
  };
}

/**
 * Review/approve/edit an entry
 */
export async function reviewEntry(
  entryId: string,
  userId: string,
  req: ReviewEntryRequest
): Promise<ReviewEntryResponse> {
  const { data: entry } = await supabase
    .from('entries')
    .select('*')
    .eq('id', entryId)
    .eq('user_id', userId)
    .single();

  if (!entry) {
    throw new Error('Entry not found');
  }

  const before = { ...entry };
  const reviewState = req.approved ? 'approved' : 'rejected';

  // Apply edits if provided
  const updates: Partial<Entry> = {
    review: reviewState,
  };

  if (req.edits) {
    if (req.edits.title) updates.title = req.edits.title;
    if (req.edits.text) updates.body = req.edits.text;
    if (req.edits.tags) {
      // Store tags in metadata
      updates.metadata = { ...entry.metadata, tags: req.edits.tags };
    }
  }

  await supabase.from('entries').update(updates).eq('id', entryId);

  // Re-embed if content changed
  let reembedded = false;
  if (req.edits?.text) {
    await embedAndStore(userId, entryId, req.edits.text);
    reembedded = true;
  }

  // Audit
  await recordAudit({
    actor_user_id: userId,
    entry_id: entryId,
    action: req.approved ? 'review_approve' : 'review_edit',
    before,
    after: updates,
  });

  return {
    id: entryId,
    status: req.approved ? 'approved' : 'changes_requested',
    reembedded,
  };
}

/**
 * Get single entry
 */
export async function getEntry(entryId: string, userId: string): Promise<any | null> {
  const { data: entry } = await supabase
    .from('entries')
    .select('*, ai_responses(*)')
    .eq('id', entryId)
    .eq('user_id', userId)
    .single();

  return entry;
}

/**
 * List user's entries
 */
export async function listEntries(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<Entry[]> {
  const { data } = await supabase
    .from('entries')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  return data || [];
}

