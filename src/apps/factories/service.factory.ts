import { Context } from "hono";
import { createDB, DB } from "@/apps/database";
import { EmailService } from "@/email-management/use-cases/email.service";
import { EmailRepositoryService } from "@/apps/database/repositories/email.repository.service";
import { ISESClient } from "@/email-management/ports/ses-client.port";
import { SESClient } from "@/apps/integrations/aws-ses";

export class ServiceFactory {
  private db: DB;
  private c: Context;

  private _emailService: EmailService | null = null;
  private _sesClient: ISESClient | null = null;

  constructor(c: Context) {
    this.c = c;
    this.db = createDB(c.env.DB);
  }

  /**
   * Create or return cached SES Client
   */
  makeSESClient(): ISESClient {
    if (!this._sesClient) {
      this._sesClient = new SESClient(
        this.c.env.AWS_ACCESS_KEY_ID,
        this.c.env.AWS_SECRET_ACCESS_KEY,
        this.c.env.AWS_REGION || 'us-east-1'
      );
    }
    return this._sesClient;
  }

  /**
   * Create or return cached Email Service
   */
  makeEmailService(): EmailService {
    if (!this._emailService) {
      const repository = new EmailRepositoryService(this.db);
      const sesClient = this.makeSESClient();
      this._emailService = new EmailService(repository, sesClient);
    }
    return this._emailService;
  }
}