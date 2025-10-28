/**
 * Admin controller
 */

import { AdminMetrics, QueueStats } from '@ai-platform/shared';
import { supabase } from '../lib/supabase.js';
import { redis } from '../lib/redis.js';

/**
 * Get system metrics
 */
export async function getMetrics(format: string): Promise<AdminMetrics | string> {
  const uptime = process.uptime();
  const memory = process.memoryUsage();

  // Count requests from in-memory (would use Prometheus in prod)
  const metrics: AdminMetrics = {
    uptime,
    memory: {
      used: memory.heapUsed,
      total: memory.heapTotal,
    },
    requests: {
      total: 0, // TODO: track via Prometheus
      success: 0,
      error: 0,
    },
  };

  if (format === 'prometheus') {
    // Return Prometheus text format
    return `
# HELP api_uptime_seconds API uptime in seconds
# TYPE api_uptime_seconds gauge
api_uptime_seconds ${uptime}

# HELP api_memory_used_bytes Memory used in bytes
# TYPE api_memory_used_bytes gauge
api_memory_used_bytes ${memory.heapUsed}
    `.trim();
  }

  return metrics;
}

/**
 * Get job queue stats
 */
export async function getQueueStats(): Promise<QueueStats> {
  const { data: queued } = await supabase
    .from('jobs')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'queued');

  const { data: running } = await supabase
    .from('jobs')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'running');

  const { data: failed } = await supabase
    .from('jobs')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'failed');

  return {
    queued: (queued as any)?.count || 0,
    inFlight: (running as any)?.count || 0,
    failed: (failed as any)?.count || 0,
  };
}

/**
 * Retry a failed job
 */
export async function retryJob(jobId: string): Promise<void> {
  const { data: job } = await supabase
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (!job) {
    throw new Error('Job not found');
  }

  if (job.status !== 'failed') {
    throw new Error('Only failed jobs can be retried');
  }

  await supabase
    .from('jobs')
    .update({ status: 'queued', attempts: 0, last_error: null })
    .eq('id', jobId);
}

