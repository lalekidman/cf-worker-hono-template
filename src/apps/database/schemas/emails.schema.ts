import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { EmailStream, EmailStatus } from '@/shared/enums';

/**
 * Emails Table Schema
 *
 * Stores records of all sent and pending emails.
 * Tracks email lifecycle from creation through delivery/bounce/complaint.
 */
export const emailsTable = sqliteTable('emails', {
  // Base entity properties
  id: text('id').primaryKey(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  _v: integer('version').notNull().default(0),

  // Recipients (stored as JSON arrays)
  to: text('to', { mode: 'json' }).notNull().$type<string[]>(),
  cc: text('cc', { mode: 'json' }).$type<string[]>(),
  bcc: text('bcc', { mode: 'json' }).$type<string[]>(),

  // Email content
  subject: text('subject').notNull(),
  htmlBody: text('html_body'),
  textBody: text('text_body'),

  // Email metadata
  stream: text('stream').notNull().$type<EmailStream>(),
  status: text('status').notNull().$type<EmailStatus>(),

  // AWS SES metadata
  messageId: text('message_id'),
  sesRequestId: text('ses_request_id'),

  // Ownership
  organizationId: text('organization_id'),
  userId: text('user_id'),

  // Timestamps
  sentAt: integer('sent_at', { mode: 'timestamp' }),
  deliveredAt: integer('delivered_at', { mode: 'timestamp' }),

  // Error tracking
  errorMessage: text('error_message'),

  // Additional metadata (JSON)
  metadata: text('metadata', { mode: 'json' }).$type<Record<string, any>>(),
}, (table) => ({
  // Index for SES messageId lookups (for event correlation)
  messageIdIdx: index('idx_emails_message_id').on(table.messageId),

  // Index for status queries
  statusIdx: index('idx_emails_status').on(table.status),

  // Index for stream queries
  streamIdx: index('idx_emails_stream').on(table.stream),

  // Index for organization queries
  organizationIdIdx: index('idx_emails_organization_id').on(table.organizationId),

  // Index for user queries
  userIdIdx: index('idx_emails_user_id').on(table.userId),

  // Index for time-based queries
  sentAtIdx: index('idx_emails_sent_at').on(table.sentAt),
}));

/**
 * Type inference for SELECT operations
 */
export type Email = typeof emailsTable.$inferSelect;

/**
 * Type inference for INSERT operations
 */
export type InsertEmail = typeof emailsTable.$inferInsert;
