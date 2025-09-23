import { Context } from "hono";
import { createDB, DB } from "@/apps/database";

// Import message services
import { MessageService } from "@/message-management/use-cases/service";
import { MessageRepositoryService } from "@/apps/database/services/message.repository.service";

// Import content thread services
import { ContentThreadService } from "@/content-thread-management/use-cases/service";
import { ContentThreadRepositoryService } from "@/apps/database/services/content-thread.repository.service";

export class ServiceFactory {
  private db: DB;
  private _messageService: MessageService | null = null;
  private _contentThreadService: ContentThreadService | null = null;

  constructor(c: Context) {
    this.db = createDB(c.env.DB);
  }

  makeMessageService(): MessageService {
    if (!this._messageService) {
      const repository = new MessageRepositoryService(this.db);
      this._messageService = new MessageService(repository);
    }
    return this._messageService;
  }

  makeContentThreadService(): ContentThreadService {
    if (!this._contentThreadService) {
      const repository = new ContentThreadRepositoryService(this.db);
      this._contentThreadService = new ContentThreadService(repository);
    }
    return this._contentThreadService;
  }
}