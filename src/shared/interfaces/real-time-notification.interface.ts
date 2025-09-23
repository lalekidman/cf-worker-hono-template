// Abstract interface for real-time notifications - domain layer doesn't know about implementation
export interface IRealTimeNotificationService {
  notifyMessageCreated(message: MessageNotificationData): Promise<void>;
  notifyMessageUpdated(message: MessageNotificationData): Promise<void>;
  notifyMessageDeleted(messageId: string, threadId: string): Promise<void>;
  notifyMessagePublished(messageId: string, threadId: string): Promise<void>;
  notifyMessageUnpublished(messageId: string, threadId: string): Promise<void>;
}

export interface MessageNotificationData {
  id: string;
  text: string;
  json?: any;
  contentType: string;
  authorId: string;
  threadId: string;
  published: boolean;
  publishedAt?: number;
  createdAt: number;
  updatedAt: number;
  edited: boolean;
  deleted: boolean;
  parentId?: string;
}