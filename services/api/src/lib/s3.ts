/**
 * S3-compatible storage client (MinIO/Supabase Storage/AWS S3)
 */

import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { logger } from './logger.js';

const endpoint = process.env.S3_ENDPOINT;
const region = process.env.S3_REGION || 'us-east-1';
const accessKeyId = process.env.S3_ACCESS_KEY_ID;
const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

if (!endpoint || !accessKeyId || !secretAccessKey) {
  throw new Error('Missing S3 environment variables');
}

export const s3Client = new S3Client({
  endpoint,
  region,
  credentials: {
    accessKeyId,
    secretAccessKey,
  },
  forcePathStyle: true, // Required for MinIO
});

logger.info('✅ S3 client initialized');

/**
 * Generate presigned URL for upload
 */
export async function generatePresignedUploadUrl(
  bucket: string,
  key: string,
  contentType: string,
  expiresIn: number = 900
): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });

  return getSignedUrl(s3Client, command, { expiresIn });
}

/**
 * Generate presigned URL for download
 */
export async function generatePresignedDownloadUrl(
  bucket: string,
  key: string,
  expiresIn: number = 900
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn });
}

/**
 * Build public URL (if bucket allows public reads)
 */
export function buildPublicUrl(bucket: string, key: string): string {
  // For MinIO/local: http://localhost:9000/bucket/key
  // For AWS S3: https://bucket.s3.region.amazonaws.com/key
  // For Supabase: https://project.supabase.co/storage/v1/object/public/bucket/key
  
  if (endpoint?.includes('supabase')) {
    return `${endpoint}/object/public/${bucket}/${key}`;
  }
  
  return `${endpoint}/${bucket}/${key}`;
}

/**
 * Delete object
 */
export async function deleteObject(bucket: string, key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  await s3Client.send(command);
  logger.debug({ bucket, key }, 'S3 object deleted');
}

