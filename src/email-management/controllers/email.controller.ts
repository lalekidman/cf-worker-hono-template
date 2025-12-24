import { Context } from 'hono';
import { ServiceFactory } from '@/apps/factories/service.factory';
import { ResponseHandler } from '@/shared/utils/response-handler';
import {
  sendEmailSchema,
  emailIdSchema,
  emailMessageIdSchema,
  listEmailsSchema,
  emailStreamStatsSchema,
} from '../validations/email.validation';
import { ZodError } from 'zod';

/**
 * Email Controller
 *
 * Handles HTTP requests for email management operations
 */
export class EmailController {
  /**
   * Send an email
   * POST /emails/send
   * Public endpoint - no authentication required
   */
  static async sendEmail(c: Context) {
    try {
      // Parse and validate request body
      const body = await c.req.json();
      const input = sendEmailSchema.parse(body);

      // Get email service
      const factory = new ServiceFactory(c);
      const emailService = factory.makeEmailService();
      const user = c.get('user') || {};
      // Send email
      const result = await emailService.sendEmail({
        ...input,
        userId: user.id || null, // Include user ID if authenticated
      });

      // Return response
      return ResponseHandler.created(c, {
        success: result.success,
        messageId: result.messageId,
        email: result.email.toObject(),
        errorMessage: result.errorMessage,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return ResponseHandler.badRequest(
          c,
          'Validation error',
          error.errors
        );
      }

      console.error('EmailController.sendEmail error:', error);
      return ResponseHandler.internalServer(
        c,
        error instanceof Error ? error.message : 'Failed to send email'
      );
    }
  }

  /**
   * Find email by ID
   * GET /emails/:id
   * Protected endpoint - requires authentication
   */
  static async findById(c: Context<{ Bindings: CloudflareBindings }>) {
    try {
      // Validate path parameter
      const id = c.req.param('id');
      const input = emailIdSchema.parse({ id });

      // Get email service
      const factory = new ServiceFactory(c);
      const emailService = factory.makeEmailService();

      // Find email
      const email = await emailService.findById(input.id);

      if (!email) {
        return ResponseHandler.notFound(c, 'Email not found');
      }

      return ResponseHandler.ok(c, email.toObject());
    } catch (error) {
      if (error instanceof ZodError) {
        return ResponseHandler.badRequest(
          c,
          'Validation error',
          error.errors
        );
      }

      console.error('EmailController.findById error:', error);
      return ResponseHandler.internalServer(
        c,
        error instanceof Error ? error.message : 'Failed to find email'
      );
    }
  }

  /**
   * Find email by SES Message ID
   * GET /emails/message/:messageId
   * Protected endpoint - requires authentication
   */
  static async findByMessageId(c: Context<{ Bindings: CloudflareBindings }>) {
    try {
      // Validate path parameter
      const messageId = c.req.param('messageId');
      const input = emailMessageIdSchema.parse({ messageId });

      // Get email service
      const factory = new ServiceFactory(c);
      const emailService = factory.makeEmailService();

      // Find email
      const email = await emailService.findByMessageId(input.messageId);

      if (!email) {
        return ResponseHandler.notFound(c, 'Email not found');
      }

      return ResponseHandler.ok(c, email.toObject());
    } catch (error) {
      if (error instanceof ZodError) {
        return ResponseHandler.badRequest(
          c,
          'Validation error',
          error.errors
        );
      }

      console.error('EmailController.findByMessageId error:', error);
      return ResponseHandler.internalServer(
        c,
        error instanceof Error ? error.message : 'Failed to find email'
      );
    }
  }

  /**
   * List emails with filtering
   * GET /emails
   * Protected endpoint - requires authentication
   */
  static async list(c: Context<{ Bindings: CloudflareBindings }>) {
    try {
      // Parse and validate query parameters
      const query = c.req.query();
      const input = listEmailsSchema.parse({
        organizationId: query.organizationId,
        userId: query.userId,
        stream: query.stream,
        status: query.status,
        limit: query.limit ? parseInt(query.limit) : undefined,
      });

      // Get email service
      const factory = new ServiceFactory(c);
      const emailService = factory.makeEmailService();

      let emails;

      // Query based on provided filters
      if (input.organizationId) {
        emails = await emailService.findByOrganization(
          input.organizationId,
          input.limit
        );
      } else if (input.userId) {
        emails = await emailService.findByUser(input.userId, input.limit);
      } else {
        // Default to user's emails
        const user = c.get('user');
        emails = await emailService.findByUser(user.id, input.limit);
      }

      return ResponseHandler.ok(c, {
        emails: emails.map((e) => e.toObject()),
        total: emails.length,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return ResponseHandler.badRequest(
          c,
          'Validation error',
          error.errors
        );
      }

      console.error('EmailController.list error:', error);
      return ResponseHandler.internalServer(
        c,
        error instanceof Error ? error.message : 'Failed to list emails'
      );
    }
  }

  /**
   * Get email stream statistics
   * GET /emails/stats/:stream
   * Protected endpoint - requires authentication
   */
  static async getStreamStats(c: Context<{ Bindings: CloudflareBindings }>) {
    try {
      // Validate path parameter
      const stream = c.req.param('stream');
      const input = emailStreamStatsSchema.parse({ stream });

      // Get email service
      const factory = new ServiceFactory(c);
      const emailService = factory.makeEmailService();

      // Get statistics
      const stats = await emailService.getStreamStats(input.stream);

      return ResponseHandler.ok(c, stats);
    } catch (error) {
      if (error instanceof ZodError) {
        return ResponseHandler.badRequest(
          c,
          'Validation error',
          error.errors
        );
      }

      console.error('EmailController.getStreamStats error:', error);
      return ResponseHandler.internalServer(
        c,
        error instanceof Error ? error.message : 'Failed to get stream statistics'
      );
    }
  }

  /**
   * Delete email by ID
   * DELETE /emails/:id
   * Protected endpoint - requires authentication
   */
  static async deleteById(c: Context<{ Bindings: CloudflareBindings }>) {
    try {
      // Validate path parameter
      const id = c.req.param('id');
      const input = emailIdSchema.parse({ id });

      // Get email service
      const factory = new ServiceFactory(c);
      const emailService = factory.makeEmailService();

      // Delete email
      const success = await emailService.deleteById(input.id);

      if (!success) {
        return ResponseHandler.notFound(c, 'Email not found or failed to delete');
      }

      return ResponseHandler.ok(c, { success: true });
    } catch (error) {
      if (error instanceof ZodError) {
        return ResponseHandler.badRequest(
          c,
          'Validation error',
          error.errors
        );
      }

      console.error('EmailController.deleteById error:', error);
      return ResponseHandler.internalServer(
        c,
        error instanceof Error ? error.message : 'Failed to delete email'
      );
    }
  }
}
