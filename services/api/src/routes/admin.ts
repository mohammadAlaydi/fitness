/**
 * Admin endpoints
 */

import { Router } from 'express';
import { requireRole } from '../middlewares/auth.js';
import { getMetrics, getQueueStats, retryJob } from '../controllers/adminController.js';

const router = Router();

// All admin routes require 'admin' role
router.use(requireRole('admin'));

/**
 * GET /api/admin/metrics
 * Prometheus metrics or JSON summary
 */
router.get('/metrics', async (req, res) => {
  try {
    const format = req.query.format || 'json';
    const metrics = await getMetrics(format as string);
    
    if (format === 'prometheus') {
      res.set('Content-Type', 'text/plain');
      res.send(metrics);
    } else {
      res.json(metrics);
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/admin/queue
 * Job queue stats
 */
router.get('/queue', async (req, res) => {
  try {
    const stats = await getQueueStats();
    res.json(stats);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/admin/jobs/:id/retry
 * Retry a failed job
 */
router.post('/jobs/:id/retry', async (req, res) => {
  try {
    await retryJob(req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;

