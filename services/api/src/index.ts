/**
 * AI Services Platform API
 * Express backend for AI orchestration, storage, and RAG
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { logger } from './lib/logger.js';
import { initSentry } from './lib/sentry.js';
import { errorHandler } from './middlewares/error.js';
import { notFoundHandler } from './middlewares/notFound.js';
import { authMiddleware } from './middlewares/auth.js';

// Routes
import healthRoutes from './routes/health.js';
import uploadsRoutes from './routes/uploads.js';
import entriesRoutes from './routes/entries.js';
import searchRoutes from './routes/search.js';
import usageRoutes from './routes/usage.js';
import adminRoutes from './routes/admin.js';
import gdprRoutes from './routes/gdpr.js';

const PORT = parseInt(process.env.PORT || '3001', 10);
const app = express();

// Initialize Sentry
initSentry(app);

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(pinoHttp({ logger }));

// Public routes (no auth)
app.use('/api/health', healthRoutes);

// Protected routes (require auth)
app.use('/api/uploads', authMiddleware, uploadsRoutes);
app.use('/api/entries', entriesRoutes); // Mixed: webhook has API key auth
app.use('/api/search', authMiddleware, searchRoutes);
app.use('/api/usage', authMiddleware, usageRoutes);
app.use('/api/admin', authMiddleware, adminRoutes);
app.use('/api/users', authMiddleware, gdprRoutes);

// Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
app.listen(PORT, '0.0.0.0', () => {
  logger.info(`🚀 API server running on port ${PORT}`);
  logger.info(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`🔗 API URL: ${process.env.API_URL || `http://localhost:${PORT}`}`);
});

export default app;

