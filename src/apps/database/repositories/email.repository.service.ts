import { BaseRepositoryService } from "@/shared/utils/repository/service.repository";
import { IEmail } from "@/email-management/entities/interfaces";
import { DB } from "@/apps/database";
import { emailsTable } from "@/apps/database/schemas/emails.schema";
import { eq, desc, and } from "drizzle-orm";
import { EmailStream, EmailStatus } from "@/shared/enums";

/**
 * Email Repository Interface
 *
 * Defines data access methods specific to Email entities
 */
export interface IEmailRepositoryService {
  findById(id: string): Promise<IEmail | null>;
  findByMessageId(messageId: string): Promise<IEmail | null>;
  findByOrganization(organizationId: string, limit?: number): Promise<IEmail[]>;
  findByUser(userId: string, limit?: number): Promise<IEmail[]>;
  findByStream(stream: EmailStream, limit?: number): Promise<IEmail[]>;
  findByStatus(status: EmailStatus, limit?: number): Promise<IEmail[]>;
  insert(data: IEmail): Promise<boolean>;
  update(id: string, data: Partial<IEmail>): Promise<boolean>;
  deleteById(id: string): Promise<boolean>;
}

/**
 * Email Repository Service
 *
 * Handles all database operations for Email entities.
 * Extends BaseRepositoryService for common CRUD operations.
 */
export class EmailRepositoryService
  extends BaseRepositoryService<IEmail>
  implements IEmailRepositoryService
{
  constructor(db: DB) {
    super(db, emailsTable);
  }

  /**
   * Find email by AWS SES Message ID
   * @param messageId - SES Message ID
   * @returns Email entity or null
   */
  async findByMessageId(messageId: string): Promise<IEmail | null> {
    const result = await this.db
      .select()
      .from(emailsTable)
      .where(eq(emailsTable.messageId, messageId))
      .limit(1);

    return result.length > 0 ? this.mapResult(result[0]) : null;
  }

  /**
   * Find emails by organization ID
   * @param organizationId - Organization ID
   * @param limit - Maximum number of results (default: 50)
   * @returns Array of email entities
   */
  async findByOrganization(
    organizationId: string,
    limit: number = 50
  ): Promise<IEmail[]> {
    const result = await this.db
      .select()
      .from(emailsTable)
      .where(eq(emailsTable.organizationId, organizationId))
      .orderBy(desc(emailsTable.createdAt))
      .limit(limit);

    return result.map(this.mapResult) as IEmail[];
  }

  /**
   * Find emails by user ID
   * @param userId - User ID
   * @param limit - Maximum number of results (default: 50)
   * @returns Array of email entities
   */
  async findByUser(userId: string, limit: number = 50): Promise<IEmail[]> {
    const result = await this.db
      .select()
      .from(emailsTable)
      .where(eq(emailsTable.userId, userId))
      .orderBy(desc(emailsTable.createdAt))
      .limit(limit);

    return result.map(this.mapResult) as IEmail[];
  }

  /**
   * Find emails by stream (configuration set)
   * @param stream - Email stream
   * @param limit - Maximum number of results (default: 50)
   * @returns Array of email entities
   */
  async findByStream(stream: EmailStream, limit: number = 50): Promise<IEmail[]> {
    const result = await this.db
      .select()
      .from(emailsTable)
      .where(eq(emailsTable.stream, stream))
      .orderBy(desc(emailsTable.createdAt))
      .limit(limit);

    return result.map(this.mapResult) as IEmail[];
  }

  /**
   * Find emails by status
   * @param status - Email status
   * @param limit - Maximum number of results (default: 50)
   * @returns Array of email entities
   */
  async findByStatus(status: EmailStatus, limit: number = 50): Promise<IEmail[]> {
    const result = await this.db
      .select()
      .from(emailsTable)
      .where(eq(emailsTable.status, status))
      .orderBy(desc(emailsTable.createdAt))
      .limit(limit);

    return result.map(this.mapResult) as IEmail[];
  }

  /**
   * Get email statistics by stream
   * @param stream - Email stream
   * @returns Statistics object
   */
  async getStreamStats(stream: EmailStream): Promise<{
    total: number;
    sent: number;
    delivered: number;
    bounced: number;
    failed: number;
  }> {
    // Note: This is a simplified version. In production, you'd use SQL COUNT queries
    const emails = await this.findByStream(stream, 1000);

    return {
      total: emails.length,
      sent: emails.filter(e => e.status === EmailStatus.SENT).length,
      delivered: emails.filter(e => e.status === EmailStatus.DELIVERED).length,
      bounced: emails.filter(e => e.status === EmailStatus.BOUNCED).length,
      failed: emails.filter(e => e.status === EmailStatus.FAILED).length,
    };
  }
}
