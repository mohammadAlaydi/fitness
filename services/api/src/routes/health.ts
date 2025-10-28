/**
 * Health check endpoint
 */

import { Router } from 'express';
import { redis } from '../lib/redis.js';
import { supabase } from '../lib/supabase.js';

const router = Router();

router.get('/', async (req, res) => {
  const health = {
    ok: true,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    services: {
      redis: false,
      supabase: false,
    },
  };

  // Check Redis
  try {
    await redis.ping();
    health.services.redis = true;
  } catch (err) {
    health.ok = false;
  }

  // Check Supabase
  try {
    const { error } = await supabase.from('user_profiles').select('user_id').limit(1);
    if (!error) {
      health.services.supabase = true;
    }
  } catch (err) {
    health.ok = false;
  }

  res.status(health.ok ? 200 : 503).json(health);
});

export default router;

