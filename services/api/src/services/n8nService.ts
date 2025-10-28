/**
 * n8n workflow trigger service
 */

import { logger } from '../lib/logger.js';

export interface N8nPayload {
  entryId: string;
  userId: string;
  title: string;
  summary: string;
  tags: string[];
}

/**
 * Trigger n8n workflow via webhook
 */
export async function triggerN8nWorkflow(payload: N8nPayload): Promise<void> {
  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (!webhookUrl) {
    logger.warn('N8N_WEBHOOK_URL not configured, skipping workflow trigger');
    return;
  }

  logger.info({ entryId: payload.entryId }, 'Triggering n8n workflow');

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Secret': process.env.N8N_WEBHOOK_SECRET || '',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`n8n webhook failed: ${response.statusText}`);
    }

    logger.info({ entryId: payload.entryId }, 'n8n workflow triggered');
  } catch (err) {
    logger.error({ err, payload }, 'Failed to trigger n8n workflow');
    // Don't throw; this is a non-critical operation
  }
}

