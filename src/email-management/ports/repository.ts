import { IBaseRepository } from "@/shared/utils/repository/interfaces.repository";
import { IEmail } from "../entities/interfaces";
import { EmailStream, EmailStatus } from "@/shared/enums";

/**
 * Email Repository Interface
 *
 * Extends base repository with email-specific query methods
 */
export interface IEmailRepositoryService extends IBaseRepository<IEmail> {
  findByMessageId(messageId: string): Promise<IEmail | null>;
  findByOrganization(organizationId: string, limit?: number): Promise<IEmail[]>;
  findByUser(userId: string, limit?: number): Promise<IEmail[]>;
  findByStream(stream: EmailStream, limit?: number): Promise<IEmail[]>;
  findByStatus(status: EmailStatus, limit?: number): Promise<IEmail[]>;
}
