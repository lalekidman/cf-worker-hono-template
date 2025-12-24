import { IEmailEntity } from "../entities/interfaces";
import { EmailStream } from "@/shared/enums";

/**
 * Send Email Input DTO
 *
 * Input parameters for sending an email
 */
export interface ISendEmailInput {
  /** Recipient email addresses */
  to: string[];

  /** CC recipients (optional) */
  cc?: string[];

  /** BCC recipients (optional) */
  bcc?: string[];

  /** Email subject */
  subject: string;

  /** HTML body content (optional if textBody provided) */
  htmlBody?: string;

  /** Plain text body content (optional if htmlBody provided) */
  textBody?: string;

  /** Email stream/configuration set */
  stream: EmailStream;

  /** Organization ID (optional) */
  organizationId?: string;

  /** User ID (optional) */
  userId?: string;

  /** Additional metadata (optional) */
  metadata?: Record<string, any>;
}

/**
 * Send Email Result DTO
 *
 * Result of sending an email
 */
export interface ISendEmailResult {
  /** Email entity */
  email: IEmailEntity;

  /** AWS SES Message ID */
  messageId: string;

  /** Success flag */
  success: boolean;

  /** Error message (if failed) */
  errorMessage?: string;
}

/**
 * Email Stream Statistics
 */
export interface IEmailStreamStats {
  stream: EmailStream;
  total: number;
  sent: number;
  delivered: number;
  bounced: number;
  failed: number;
  deliveryRate: number; // delivered / sent
  bounceRate: number; // bounced / sent
}

/**
 * Email Service Interface
 *
 * Defines business operations for email management
 */
export interface IEmailService {
  /**
   * Send an email via AWS SES
   * @param input - Email parameters
   * @returns Send result with email entity and SES metadata
   */
  sendEmail(input: ISendEmailInput): Promise<ISendEmailResult>;

  /**
   * Find email by ID
   * @param id - Email ID
   * @returns Email entity or null
   */
  findById(id: string): Promise<IEmailEntity | null>;

  /**
   * Find email by SES Message ID
   * @param messageId - AWS SES Message ID
   * @returns Email entity or null
   */
  findByMessageId(messageId: string): Promise<IEmailEntity | null>;

  /**
   * Find emails by organization
   * @param organizationId - Organization ID
   * @param limit - Maximum results (default: 50)
   * @returns Array of email entities
   */
  findByOrganization(organizationId: string, limit?: number): Promise<IEmailEntity[]>;

  /**
   * Find emails by user
   * @param userId - User ID
   * @param limit - Maximum results (default: 50)
   * @returns Array of email entities
   */
  findByUser(userId: string, limit?: number): Promise<IEmailEntity[]>;

  /**
   * Get statistics for an email stream
   * @param stream - Email stream
   * @returns Stream statistics
   */
  getStreamStats(stream: EmailStream): Promise<IEmailStreamStats>;

  /**
   * Delete email by ID
   * @param id - Email ID
   * @returns True if deleted successfully
   */
  deleteById(id: string): Promise<boolean>;
}
