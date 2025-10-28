/**
 * Upload presign endpoint
 */

import { Router } from 'express';
import { z } from 'zod';
import { PresignRequestSchema, PresignResponseSchema } from '@ai-platform/shared';
import { generatePresignedUploadUrl, buildPublicUrl } from '../lib/s3.js';
import { AuthRequest } from '../middlewares/auth.js';
import { logger } from '../lib/logger.js';

const router = Router();

/**
 * POST /api/uploads/presign
 * Generate presigned URL for uploading a file
 */
router.post('/presign', async (req: AuthRequest, res) => {
  try {
    const body = PresignRequestSchema.parse(req.body);
    const userId = req.user!.id;

    // Generate unique key: uploads/{userId}/yyyy/mm/dd/{uuid}.{ext}
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const uuid = crypto.randomUUID();
    const ext = body.filename.split('.').pop() || 'bin';
    const key = `uploads/${userId}/${year}/${month}/${day}/${uuid}.${ext}`;

    const bucket = process.env.S3_BUCKET_UPLOADS || 'uploads';
    const expiresInSec = 900; // 15 minutes

    const uploadUrl = await generatePresignedUploadUrl(
      bucket,
      key,
      body.contentType,
      expiresInSec
    );

    const publicUrl = buildPublicUrl(bucket, key);

    const response: z.infer<typeof PresignResponseSchema> = {
      uploadUrl,
      key,
      publicUrl,
      expiresInSec,
    };

    logger.info({ userId, key }, 'Presigned URL generated');
    res.json(response);
  } catch (err) {
    logger.error({ err }, 'Presign error');
    res.status(400).json({ error: 'Invalid request' });
  }
});

export default router;

