import { Context } from "hono";
import { createDB, DB } from "@/apps/database";

// Import message services
import { MessageService } from "@/message-management/use-cases/service";
import { MessageRepositoryService } from "@/apps/database/services/message.repository.service";

// Import content thread services
import { ContentThreadService } from "@/content-thread-management/use-cases/service";
import { ContentThreadRepositoryService } from "@/apps/database/services/content-thread.repository.service";

// Import chat room services
import { ChatRoomService } from "@/chat-room-management/use-cases/service";
import { ChatRoomRepositoryService } from "@/apps/database/services/chat-room.repository.service";

// Import real-time notification service
import { DurableObjectNotificationService } from "@/apps/integrations/real-time/durable-object-notification.service";
import { MessageNotificationService } from "@/message-management/use-cases";

export class ServiceFactory {
  private db: DB;
  private context: Context;
  private _messageService: MessageService | null = null;
  private _contentThreadService: ContentThreadService | null = null;
  private _chatRoomService: ChatRoomService | null = null;
  private messageNotificationService: MessageNotificationService | null = null;

  constructor(c: Context) {
    this.context = c;
    this.db = createDB(c.env.DB);
  }

  makeMessageService(): MessageService {
    if (!this._messageService) {
      const repository = new MessageRepositoryService(this.db);
      this._messageService = new MessageService(repository, this.makeMessageNotificationService());
    }
    return this._messageService;
  }
  makeMessageNotificationService(): MessageNotificationService {
    if (!this.messageNotificationService) {
      const realTimeNotificationService = new DurableObjectNotificationService(this.context);
      this.messageNotificationService = new MessageNotificationService(realTimeNotificationService);
    }
    return this.messageNotificationService;
  }

  makeContentThreadService(): ContentThreadService {
    if (!this._contentThreadService) {
      const repository = new ContentThreadRepositoryService(this.db);
      this._contentThreadService = new ContentThreadService(repository);
    }
    return this._contentThreadService;
  }

  makeChatRoomService(): ChatRoomService {
    if (!this._chatRoomService) {
      const repository = new ChatRoomRepositoryService(this.db);
      this._chatRoomService = new ChatRoomService(repository);
    }
    return this._chatRoomService;
  }
}