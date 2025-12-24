import { z } from 'zod';
import { EmailStream, EmailStatus } from '@/shared/enums';

/**
 * Email address validation schema
 */
const emailAddressSchema = z.string().email('Invalid email address');

/**
 * Email Stream enum validation
 */
export const emailStreamSchema = z.enum([
  EmailStream.TRANSACTIONAL,
  EmailStream.WORKSPACE,
  EmailStream.COMMUNITY,
  EmailStream.NEWS,
  EmailStream.PROMOTIONAL,
  EmailStream.APPS,
]);

/**
 * Email Status enum validation
 */
export const emailStatusSchema = z.enum([
  EmailStatus.PENDING,
  EmailStatus.SENT,
  EmailStatus.DELIVERED,
  EmailStatus.BOUNCED,
  EmailStatus.COMPLAINED,
  EmailStatus.REJECTED,
  EmailStatus.FAILED,
]);

/**
 * Send Email Input Schema
 *
 * Validation for email sending requests
 */
export const sendEmailSchema = z.object({
  to: z.array(emailAddressSchema).min(1, 'At least one recipient is required'),
  cc: z.array(emailAddressSchema).optional(),
  bcc: z.array(emailAddressSchema).optional(),
  subject: z.string().min(1, 'Subject is required').max(998, 'Subject too long'),
  htmlBody: z.string().optional(),
  textBody: z.string().optional(),
  stream: emailStreamSchema.default(EmailStream.TRANSACTIONAL),
  organizationId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  metadata: z.record(z.any()).optional(),
}).refine(
  (data) => data.htmlBody || data.textBody,
  {
    message: 'Either htmlBody or textBody must be provided',
    path: ['htmlBody'],
  }
);

/**
 * Email ID Parameter Schema
 */
export const emailIdSchema = z.object({
  id: z.string().uuid('Invalid email ID'),
});

/**
 * Email Message ID Parameter Schema
 */
export const emailMessageIdSchema = z.object({
  messageId: z.string().min(1, 'Message ID is required'),
});

/**
 * List Emails Query Schema
 */
export const listEmailsSchema = z.object({
  organizationId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  stream: emailStreamSchema.optional(),
  status: emailStatusSchema.optional(),
  limit: z.number().min(1).max(100).default(50),
});

/**
 * Email Stream Stats Query Schema
 */
export const emailStreamStatsSchema = z.object({
  stream: emailStreamSchema,
});

// Export types inferred from schemas
export type SendEmailInput = z.infer<typeof sendEmailSchema>;
export type EmailIdInput = z.infer<typeof emailIdSchema>;
export type EmailMessageIdInput = z.infer<typeof emailMessageIdSchema>;
export type ListEmailsInput = z.infer<typeof listEmailsSchema>;
export type EmailStreamStatsInput = z.infer<typeof emailStreamStatsSchema>;
