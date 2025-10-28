/**
 * GDPR compliance endpoints
 */

import { Router } from 'express';
import { AuthRequest } from '../middlewares/auth.js';
import { exportUserData, deleteUserData } from '../controllers/gdprController.js';

const router = Router();

/**
 * GET /api/users/me/export
 * Export all user data (GDPR)
 */
router.get('/me/export', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const data = await exportUserData(userId);
    
    res.set('Content-Disposition', `attachment; filename="user-data-${userId}.json"`);
    res.set('Content-Type', 'application/json');
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /api/users/me
 * Schedule user data deletion (GDPR)
 */
router.delete('/me', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    await deleteUserData(userId);
    res.status(202).json({ message: 'Deletion scheduled' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

