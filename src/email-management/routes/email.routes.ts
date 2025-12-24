import { Hono } from 'hono';
import { authMiddleware } from '@/apps/middleware/auth';
import { EmailController } from '../controllers/email.controller';

/**
 * Email REST Routes
 *
 * Defines HTTP routes for email management operations
 */
export function makeEmailRoutes() {
  const app = new Hono<{ Bindings: CloudflareBindings }>();

  /**
   * POST /emails/send
   * Send an email
   * Public endpoint - no authentication required
   */
  app.post('/send', EmailController.sendEmail);

  /**
   * Protected routes - require authentication
   */
  app.use('/*', authMiddleware);

  /**
   * GET /emails/:id
   * Find email by ID
   */
  app.get('/:id', EmailController.findById);

  /**
   * GET /emails/message/:messageId
   * Find email by SES Message ID
   */
  app.get('/message/:messageId', EmailController.findByMessageId);

  /**
   * GET /emails
   * List emails with filtering
   */
  app.get('/', EmailController.list);

  /**
   * GET /emails/stats/:stream
   * Get email stream statistics
   */
  app.get('/stats/:stream', EmailController.getStreamStats);

  /**
   * DELETE /emails/:id
   * Delete email by ID
   */
  app.delete('/:id', EmailController.deleteById);

  return app;
}

export type EmailRouter = ReturnType<typeof makeEmailRoutes>;
