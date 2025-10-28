/**
 * Usage tracking controller
 */

import { UsageResponse } from '@ai-platform/shared';
import { supabase } from '../lib/supabase.js';
import { parsePeriod } from '@ai-platform/shared';

/**
 * Get user's usage for a period
 */
export async function getUserUsage(userId: string, period: string): Promise<UsageResponse> {
  // Parse period (YYYY-MM or YYYY-MM-DD)
  const { start, end } = parsePeriod(period);

  const { data } = await supabase
    .from('usage_daily')
    .select('*')
    .eq('user_id', userId)
    .gte('day', start.toISOString().split('T')[0])
    .lte('day', end.toISOString().split('T')[0]);

  if (!data || data.length === 0) {
    return {
      period,
      actions: 0,
      tokens: { prompt: 0, completion: 0 },
      costUsd: 0,
    };
  }

  // Aggregate
  const totals = data.reduce(
    (acc, row) => ({
      actions: acc.actions + row.actions,
      prompt: acc.prompt + row.tokens_prompt,
      completion: acc.completion + row.tokens_completion,
      cost: acc.cost + parseFloat(row.cost_usd),
    }),
    { actions: 0, prompt: 0, completion: 0, cost: 0 }
  );

  return {
    period,
    actions: totals.actions,
    tokens: {
      prompt: totals.prompt,
      completion: totals.completion,
    },
    costUsd: totals.cost,
  };
}

