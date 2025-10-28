/**
 * GDPR compliance controller
 */

import { supabase } from '../lib/supabase.js';
import { recordAudit } from '../services/auditService.js';
import { logger } from '../lib/logger.js';

/**
 * Export all user data
 */
export async function exportUserData(userId: string): Promise<Record<string, any>> {
  logger.info({ userId }, 'Exporting user data');

  // Fetch all user-related data
  const [profile, entries, embeddings, audits, usage] = await Promise.all([
    supabase.from('user_profiles').select('*').eq('user_id', userId).single(),
    supabase.from('entries').select('*').eq('user_id', userId),
    supabase.from('embeddings').select('*').eq('user_id', userId),
    supabase.from('audits').select('*').eq('actor_user_id', userId),
    supabase.from('usage_daily').select('*').eq('user_id', userId),
  ]);

  // Audit export
  await recordAudit({
    actor_user_id: userId,
    action: 'gdpr_export',
  });

  return {
    user_id: userId,
    exported_at: new Date().toISOString(),
    profile: profile.data,
    entries: entries.data,
    embeddings: embeddings.data,
    audits: audits.data,
    usage: usage.data,
  };
}

/**
 * Schedule user data deletion
 */
export async function deleteUserData(userId: string): Promise<void> {
  logger.info({ userId }, 'Scheduling user deletion');

  // Audit deletion request
  await recordAudit({
    actor_user_id: userId,
    action: 'delete',
  });

  // In production, schedule async deletion job
  // For MVP, delete immediately (Postgres CASCADE handles relations)
  const { error } = await supabase.auth.admin.deleteUser(userId);

  if (error) {
    logger.error({ error, userId }, 'Failed to delete user');
    throw new Error('Deletion failed');
  }

  logger.info({ userId }, 'User deleted');
}

