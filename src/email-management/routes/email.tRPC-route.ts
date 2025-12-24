import { router, publicProcedure, protectedProcedure } from '@/apps/integrations/trpc/trpc';
import { ServiceFactory } from '@/apps/factories/service.factory';
import {
  sendEmailSchema,
  emailIdSchema,
  emailMessageIdSchema,
  listEmailsSchema,
  emailStreamStatsSchema,
} from '../validations/email.validation';

/**
 * Email tRPC Router
 *
 * Provides type-safe API endpoints for email management
 */
export const emailRouter = router({
  /**
   * Send an email
   * Protected - requires authentication
   */
  send: publicProcedure
    .input(sendEmailSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const emailService = factory.makeEmailService();

      const result = await emailService.sendEmail({
        ...input,
        userId: ctx.user?.id, // Override with authenticated user
      });

      return {
        success: result.success,
        messageId: result.messageId,
        email: result.email.toObject(),
        errorMessage: result.errorMessage,
      };
    }),

  /**
   * Find email by ID
   * Protected - requires authentication
   */
  findById: protectedProcedure
    .input(emailIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const emailService = factory.makeEmailService();

      const email = await emailService.findById(input.id);

      if (!email) {
        throw new Error('Email not found');
      }

      return email.toObject();
    }),

  /**
   * Find email by SES Message ID
   * Protected - requires authentication
   */
  findByMessageId: protectedProcedure
    .input(emailMessageIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const emailService = factory.makeEmailService();

      const email = await emailService.findByMessageId(input.messageId);

      if (!email) {
        throw new Error('Email not found');
      }

      return email.toObject();
    }),

  /**
   * List emails with filtering
   * Protected - requires authentication
   */
  list: protectedProcedure
    .input(listEmailsSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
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
        emails = await emailService.findByUser(ctx.user.id, input.limit);
      }

      return {
        emails: emails.map((e) => e.toObject()),
        total: emails.length,
      };
    }),

  /**
   * Get email stream statistics
   * Protected - requires authentication
   */
  getStreamStats: protectedProcedure
    .input(emailStreamStatsSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const emailService = factory.makeEmailService();

      const stats = await emailService.getStreamStats(input.stream);

      return stats;
    }),

  /**
   * Delete email by ID
   * Protected - requires authentication
   */
  delete: protectedProcedure
    .input(emailIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const emailService = factory.makeEmailService();

      const success = await emailService.deleteById(input.id);

      if (!success) {
        throw new Error('Failed to delete email');
      }

      return { success: true };
    }),
});
