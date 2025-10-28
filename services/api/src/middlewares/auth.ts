/**
 * Authentication middleware
 * Validates Supabase JWT or API key
 */

import { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase.js';
import { logger } from '../lib/logger.js';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email?: string;
    role?: string;
  };
  apiKey?: {
    id: string;
    scopes: string[];
  };
}

export async function authMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const apiKeyHeader = req.headers['x-api-key'];

    // Check for API key (webhooks, partners)
    if (apiKeyHeader) {
      const isValid = await validateApiKey(apiKeyHeader as string);
      if (isValid) {
        req.apiKey = isValid;
        return next();
      }
      res.status(401).json({ error: 'Invalid API key' });
      return;
    }

    // Check for Bearer token (Supabase JWT)
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing authorization header' });
      return;
    }

    const token = authHeader.slice(7);

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      logger.warn({ error }, 'Invalid JWT token');
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    // Fetch user profile for role
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('user_id', user.id)
      .single();

    req.user = {
      id: user.id,
      email: user.email,
      role: profile?.role || 'user',
    };

    next();
  } catch (err) {
    logger.error({ err }, 'Auth middleware error');
    res.status(500).json({ error: 'Authentication failed' });
  }
}

/**
 * Validate API key from database
 */
async function validateApiKey(
  token: string
): Promise<{ id: string; scopes: string[] } | null> {
  // Hash the token and check against database
  const { data } = await supabase
    .from('api_keys')
    .select('id, scopes')
    .eq('token_hash', hashApiKey(token))
    .single();

  if (!data) return null;

  // Update last_used_at
  await supabase
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', data.id);

  return { id: data.id, scopes: data.scopes };
}

/**
 * Simple hash for API keys (use crypto.createHash in production)
 */
function hashApiKey(token: string): string {
  // TODO: Use proper crypto hash (SHA-256)
  return Buffer.from(token).toString('base64');
}

/**
 * Require specific role
 */
export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role || 'user')) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    next();
  };
}

