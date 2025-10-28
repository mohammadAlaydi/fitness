/**
 * Utility functions shared across web, mobile, and API
 */

/**
 * Format USD currency
 */
export function formatUsd(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

/**
 * Format large numbers with K/M suffix
 */
export function formatNumber(num: number): string {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1)}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1)}K`;
  }
  return num.toString();
}

/**
 * Generate a simple hash for caching keys
 */
export function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}

/**
 * Sleep utility for retries
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Exponential backoff delay
 */
export function exponentialBackoff(attempt: number, baseMs: number = 1000, maxMs: number = 30000): number {
  const delay = Math.min(baseMs * Math.pow(2, attempt), maxMs);
  const jitter = delay * 0.1 * Math.random();
  return delay + jitter;
}

/**
 * Chunk text by token count (rough approximation: 1 token ≈ 4 chars)
 */
export function chunkText(text: string, maxTokens: number = 800, overlap: number = 100): string[] {
  const maxChars = maxTokens * 4;
  const overlapChars = overlap * 4;
  const chunks: string[] = [];
  
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + maxChars, text.length);
    chunks.push(text.slice(start, end));
    start = end - overlapChars;
    if (start >= text.length) break;
  }
  
  return chunks;
}

/**
 * Truncate string to max length
 */
export function truncate(str: string, maxLen: number = 100): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + '...';
}

/**
 * Parse period string (YYYY-MM or YYYY-MM-DD)
 */
export function parsePeriod(period: string): { start: Date; end: Date } {
  if (period.match(/^\d{4}-\d{2}$/)) {
    // Monthly period
    const [year, month] = period.split('-').map(Number);
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);
    return { start, end };
  } else if (period.match(/^\d{4}-\d{2}-\d{2}$/)) {
    // Daily period
    const start = new Date(period);
    const end = new Date(period);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }
  throw new Error('Invalid period format. Use YYYY-MM or YYYY-MM-DD');
}

