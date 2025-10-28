/**
 * Audit logging service
 */

import { AuditAction } from '@ai-platform/shared';
import { supabase } from '../lib/supabase.js';
import { logger } from '../lib/logger.js';

export interface AuditEntry {
  actor_user_id?: string;
  entry_id?: string;
  action: AuditAction;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ip?: string;
  user_agent?: string;
}

/**
 * Record an audit event
 */
export async function recordAudit(entry: AuditEntry): Promise<void> {
  try {
    await supabase.from('audits').insert({
      actor_user_id: entry.actor_user_id,
      entry_id: entry.entry_id,
      action: entry.action,
      before: entry.before,
      after: entry.after,
      ip: entry.ip,
      user_agent: entry.user_agent,
    });

    logger.debug({ action: entry.action, entryId: entry.entry_id }, 'Audit recorded');
  } catch (err) {
    logger.error({ err, entry }, 'Failed to record audit');
    // Don't throw; auditing is non-critical
  }
}

