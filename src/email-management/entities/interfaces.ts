import { IEntityBaseProperties, IEntityMethodBaseProperties } from "@/shared/utils/entities";
import { EmailStream, EmailStatus } from "@/shared/enums";

/**
 * Email Base Interface
 *
 * Represents a sent or pending email in the system.
 * Extends base entity properties (id, createdAt, updatedAt, _v).
 */
export interface IEmail extends IEntityBaseProperties {
  /** Email recipients (to addresses) */
  to: string[];

  /** Carbon copy recipients (optional) */
  cc: string[];

  /** Blind carbon copy recipients (optional) */
  bcc: string[];

  /** Email subject line */
  subject: string;

  /** HTML body content (optional if textBody provided) */
  htmlBody: string;

  /** Plain text body content (optional if htmlBody provided) */
  textBody: string;

  /** Email stream/configuration set */
  stream: EmailStream;

  /** Current status of the email */
  status: EmailStatus;

  /** AWS SES Message ID (assigned after sending) */
  messageId: string;

  /** AWS SES Request ID (for debugging) */
  sesRequestId: string;

  /** ID of organization that sent the email (optional) */
  organizationId: string;

  /** ID of user who initiated the send (optional) */
  userId: string;

  /** Timestamp when email was sent to SES (optional) */
  sentAt: Date;

  /** Timestamp when delivery was confirmed (optional) */
  deliveredAt: Date;

  /** Error message if send failed (optional) */
  errorMessage: string;

  /** Additional metadata (JSON) */
  metadata: Record<string, any>;
}

/**
 * Email Entity Interface
 *
 * Business logic methods for Email entity
 */
export interface IEmailEntity extends IEntityMethodBaseProperties<IEmail> {
  /**
   * Validate email recipients (RFC 5322 compliance)
   * @returns true if all recipients are valid email addresses
   */
  validateRecipients(): boolean;

  /**
   * Validate email content
   * @returns true if either htmlBody or textBody is provided
   */
  validateContent(): boolean;

  /**
   * Check if email can be sent
   * @returns true if all validations pass
   */
  canSend(): boolean;

  /**
   * Get all recipients (to + cc + bcc combined)
   * @returns array of all recipient email addresses
   */
  getAllRecipients(): string[];

  /**
   * Mark email as sent
   * @param messageId - AWS SES Message ID
   * @param sesRequestId - AWS SES Request ID
   */
  markAsSent(messageId: string, sesRequestId: string): void;

  /**
   * Mark email as delivered
   * @param deliveredAt - Delivery timestamp
   */
  markAsDelivered(deliveredAt: Date): void;

  /**
   * Mark email as failed
   * @param errorMessage - Error description
   */
  markAsFailed(errorMessage: string): void;

  /**
   * Mark email as bounced
   */
  markAsBounced(): void;

  /**
   * Mark email as complained
   */
  markAsComplained(): void;

  /**
   * Mark email as rejected
   * @param errorMessage - Rejection reason
   */
  markAsRejected(errorMessage: string): void;
}
