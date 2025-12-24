import { EmailStream } from "@/shared/enums";

/**
 * SES Send Email Request
 *
 * Parameters for sending an email via AWS SES
 */
export interface ISendEmailRequest {
  /** From email address */
  from: string;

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

  /** Configuration Set (email stream) */
  configurationSetName: EmailStream;

  /** Reply-To email address (optional) */
  replyTo?: string[];

  /** Additional email tags for tracking (optional) */
  tags?: Array<{ Name: string; Value: string }>;
}

/**
 * SES Send Email Response
 *
 * Response from AWS SES after sending an email
 */
export interface ISendEmailResponse {
  /** AWS SES Message ID */
  messageId: string;

  /** AWS SES Request ID (for debugging) */
  requestId: string;
}

/**
 * SES Client Port (Interface)
 *
 * Defines the contract for email sending.
 * This is a PORT in Clean Architecture - the use-case layer depends on this abstraction.
 * The concrete implementation (ADAPTER) lives in apps/integrations/aws-ses.
 */
export interface ISESClient {
  /**
   * Send an email via AWS SES v2 API
   * @param request - Email request parameters
   * @returns SES response with messageId and requestId
   * @throws Error if SES API call fails
   */
  sendEmail(request: ISendEmailRequest): Promise<ISendEmailResponse>;

  /**
   * Send a raw MIME email via AWS SES v2 API
   * @param rawMessage - Raw MIME message (RFC 5322)
   * @param configurationSetName - Configuration Set name
   * @returns SES response with messageId and requestId
   * @throws Error if SES API call fails
   */
  sendRawEmail(
    rawMessage: string,
    configurationSetName: EmailStream
  ): Promise<ISendEmailResponse>;
}
