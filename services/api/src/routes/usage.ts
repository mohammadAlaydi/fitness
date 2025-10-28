/**
 * Usage tracking endpoint
 */

import { Router } from 'express';
import { AuthRequest } from '../middlewares/auth.js';
import { getUserUsage } from '../controllers/usageController.js';

const router = Router();

/**
 * GET /api/usage/me?period=2025-10
 * Get usage stats for current user
 */
router.get('/me', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const period = (req.query.period as string) || new Date().toISOString().slice(0, 7);
    const usage = await getUserUsage(userId, period);
    res.json(usage);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

