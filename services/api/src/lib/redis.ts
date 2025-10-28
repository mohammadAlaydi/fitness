/**
 * Redis client for caching and rate limiting
 */

import Redis from 'ioredis';
import { logger } from './logger.js';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  lazyConnect: true,
});

redis.on('connect', () => {
  logger.info('✅ Redis connected');
});

redis.on('error', (err) => {
  logger.error({ err }, 'Redis error');
});

// Connect
redis.connect().catch((err) => {
  logger.error({ err }, 'Failed to connect to Redis');
});

/**
 * Cache helper with TTL
 */
export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const value = await redis.get(key);
    return value ? JSON.parse(value) : null;
  } catch (err) {
    logger.error({ err, key }, 'Cache get error');
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSec: number = 3600): Promise<void> {
  try {
    await redis.setex(key, ttlSec, JSON.stringify(value));
  } catch (err) {
    logger.error({ err, key }, 'Cache set error');
  }
}

export async function cacheDel(key: string): Promise<void> {
  try {
    await redis.del(key);
  } catch (err) {
    logger.error({ err, key }, 'Cache delete error');
  }
}

