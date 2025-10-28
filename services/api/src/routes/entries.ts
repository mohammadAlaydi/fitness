/**
 * Entries endpoints
 */

import { Router } from 'express';
import {
  CreateEntryRequestSchema,
  WebhookEntryRequestSchema,
  ProcessEntryRequestSchema,
  ReviewEntryRequestSchema,
} from '@ai-platform/shared';
import { AuthRequest, authMiddleware } from '../middlewares/auth.js';
import { createEntry, processEntry, reviewEntry, getEntry, listEntries } from '../controllers/entriesController.js';

const router = Router();

/**
 * POST /api/entries
 * Create a new entry (authenticated users)
 */
router.post('/', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const body = CreateEntryRequestSchema.parse(req.body);
    const userId = req.user!.id;
    const response = await createEntry(userId, body);
    res.json(response);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Invalid request' });
  }
});

/**
 * POST /api/entries/webhook
 * Create entry via webhook (API key auth)
 */
router.post('/webhook', async (req: AuthRequest, res) => {
  try {
    // Verify API key in middleware
    if (!req.apiKey || !req.apiKey.scopes.includes('webhook')) {
      res.status(403).json({ error: 'Missing webhook scope' });
      return;
    }

    const body = WebhookEntryRequestSchema.parse(req.body);
    // For webhooks, use a system user or create from external source
    const response = await createEntry('system', { ...body, source: 'partner' });
    res.json(response);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Invalid request' });
  }
});

/**
 * GET /api/entries
 * List user's entries
 */
router.get('/', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const entries = await listEntries(userId, limit, offset);
    res.json({ entries });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/entries/:id
 * Get a single entry
 */
router.get('/:id', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const entry = await getEntry(req.params.id, userId);
    if (!entry) {
      res.status(404).json({ error: 'Entry not found' });
      return;
    }
    res.json(entry);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/entries/:id/process
 * Trigger processing (or reprocessing)
 */
router.post('/:id/process', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const body = ProcessEntryRequestSchema.parse(req.body);
    const userId = req.user!.id;
    const response = await processEntry(req.params.id, userId, body.force || false);
    res.json(response);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/entries/:id/review
 * Approve or edit an entry
 */
router.post('/:id/review', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const body = ReviewEntryRequestSchema.parse(req.body);
    const userId = req.user!.id;
    const response = await reviewEntry(req.params.id, userId, body);
    res.json(response);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;

