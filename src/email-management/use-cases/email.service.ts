import { BaseService } from "@/shared/utils/services/service";
import { IEmail, IEmailEntity } from "../entities/interfaces";
import { EmailEntity } from "../entities";
import {
  IEmailService,
  ISendEmailInput,
  ISendEmailResult,
  IEmailStreamStats,
} from "./interfaces";
import {
  IEmailRepositoryService,
} from "../ports/repository";
import { ISESClient } from "../ports/ses-client.port";
import { EmailStream, EmailStatus, EMAIL_STREAM_CONFIG } from "@/shared/enums";

/**
 * Email Service
 *
 * Orchestrates email sending and management.
 * Handles business logic for creating, sending, and tracking emails.
 */
export class EmailService extends BaseService<IEmail, IEmailEntity> implements IEmailService {

  constructor(
    protected readonly serviceRepository: IEmailRepositoryService,
    private readonly sesClient: ISESClient
  ) {
    super(EmailEntity);
  }

  /**
   * Send an email via AWS SES
   *
   * 1. Create email entity
   * 2. Validate email can be sent
   * 3. Send via SES
   * 4. Update entity with SES metadata
   * 5. Store in database
   *
   * @param input - Email parameters
   * @returns Send result with email entity and SES metadata
   * @throws Error if validation fails or SES returns error
   */
  async sendEmail(input: ISendEmailInput): Promise<ISendEmailResult> {
    try {
      // Create email entity
      const email = new EmailEntity({
        to: input.to,
        cc: input.cc,
        bcc: input.bcc,
        subject: input.subject,
        htmlBody: input.htmlBody,
        textBody: input.textBody,
        stream: input.stream,
        status: EmailStatus.PENDING,
        organizationId: input.organizationId,
        userId: input.userId,
        metadata: input.metadata,
      });

      // Validate email can be sent
      if (!email.canSend()) {
        throw new Error(
          'Email validation failed: Missing required content or invalid recipients'
        );
      }

      // Get stream configuration
      const streamConfig = EMAIL_STREAM_CONFIG[input.stream];
      if (!streamConfig) {
        throw new Error(`Invalid email stream: ${input.stream}`);
      }

      // Send via AWS SES
      const sesResponse = await this.sesClient.sendEmail({
        from: streamConfig.from,
        to: input.to,
        cc: input.cc,
        bcc: input.bcc,
        subject: input.subject,
        htmlBody: input.htmlBody,
        textBody: input.textBody,
        configurationSetName: input.stream,
      });

      // Mark email as sent with SES metadata
      email.markAsSent(sesResponse.messageId, sesResponse.requestId);

      // Store in database
      const stored = await this.serviceRepository.insert(email.toObject());

      if (!stored) {
        console.error('Failed to store email in database:', email.toObject());
        // Note: Email was sent successfully via SES but not stored
        // This is a data consistency issue but not a send failure
      }

      return {
        email,
        messageId: sesResponse.messageId,
        success: true,
      };
    } catch (error) {
      console.error('EmailService.sendEmail error:', error);

      // Create failed email entity (if we got past entity creation)
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      // Try to create a failed email record
      try {
        const failedEmail = new EmailEntity({
          to: input.to,
          cc: input.cc,
          bcc: input.bcc,
          subject: input.subject,
          htmlBody: input.htmlBody,
          textBody: input.textBody,
          stream: input.stream,
          status: EmailStatus.FAILED,
          errorMessage: errorMessage,
          organizationId: input.organizationId,
          userId: input.userId,
          metadata: input.metadata,
        });

        await this.serviceRepository.insert(failedEmail.toObject());

        return {
          email: failedEmail,
          messageId: '',
          success: false,
          errorMessage,
        };
      } catch (dbError) {
        console.error('Failed to store failed email record:', dbError);
      }

      // Re-throw original error
      throw error;
    }
  }

  /**
   * Find email by SES Message ID
   *
   * @param messageId - AWS SES Message ID
   * @returns Email entity or null
   */
  async findByMessageId(messageId: string): Promise<IEmailEntity | null> {
    const result = await this.serviceRepository.findByMessageId(messageId);
    return result ? new EmailEntity(result) : null;
  }

  /**
   * Find emails by organization
   *
   * @param organizationId - Organization ID
   * @param limit - Maximum results (default: 50)
   * @returns Array of email entities
   */
  async findByOrganization(
    organizationId: string,
    limit: number = 50
  ): Promise<IEmailEntity[]> {
    const results = await this.serviceRepository.findByOrganization(
      organizationId,
      limit
    );
    return results.map((r) => new EmailEntity(r));
  }

  /**
   * Find emails by user
   *
   * @param userId - User ID
   * @param limit - Maximum results (default: 50)
   * @returns Array of email entities
   */
  async findByUser(userId: string, limit: number = 50): Promise<IEmailEntity[]> {
    const results = await this.serviceRepository.findByUser(userId, limit);
    return results.map((r) => new EmailEntity(r));
  }

  /**
   * Get statistics for an email stream
   *
   * @param stream - Email stream
   * @returns Stream statistics with delivery and bounce rates
   */
  async getStreamStats(stream: EmailStream): Promise<IEmailStreamStats> {
    const emails = await this.serviceRepository.findByStream(stream, 1000);

    const total = emails.length;
    const sent = emails.filter((e) => e.status === EmailStatus.SENT).length;
    const delivered = emails.filter(
      (e) => e.status === EmailStatus.DELIVERED
    ).length;
    const bounced = emails.filter((e) => e.status === EmailStatus.BOUNCED).length;
    const failed = emails.filter((e) => e.status === EmailStatus.FAILED).length;

    const deliveryRate = sent > 0 ? (delivered / sent) * 100 : 0;
    const bounceRate = sent > 0 ? (bounced / sent) * 100 : 0;

    return {
      stream,
      total,
      sent,
      delivered,
      bounced,
      failed,
      deliveryRate: Number(deliveryRate.toFixed(2)),
      bounceRate: Number(bounceRate.toFixed(2)),
    };
  }
}
