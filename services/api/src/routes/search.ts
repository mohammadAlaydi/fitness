/**
 * Search/RAG endpoint
 */

import { Router } from 'express';
import { SearchRequestSchema } from '@ai-platform/shared';
import { AuthRequest } from '../middlewares/auth.js';
import { search } from '../controllers/searchController.js';

const router = Router();

/**
 * GET /api/search?q=...&k=10
 * Vector similarity search with RAG answer
 */
router.get('/', async (req: AuthRequest, res) => {
  try {
    const query = SearchRequestSchema.parse({
      q: req.query.q,
      k: req.query.k ? parseInt(req.query.k as string) : 10,
      filters: req.query.filters ? JSON.parse(req.query.filters as string) : undefined,
    });

    const userId = req.user!.id;
    const response = await search(userId, query);
    res.json(response);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;

