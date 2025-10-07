import { IMessage } from "@/exports";

// Abstract interface for real-time notifications - domain layer doesn't know about implementation
export interface IRealTimeNotificationService {
  notifyMessageCreated(message: MessageNotificationData): Promise<void>;
  notifyMessageUpdated(message: MessageNotificationData): Promise<void>;
  notifyMessageDeleted(messageId: string, threadId: string): Promise<void>;
  notifyMessagePublished(messageId: string, threadId: string): Promise<void>;
  notifyMessageUnpublished(messageId: string, threadId: string): Promise<void>;
}

export interface MessageNotificationData extends IMessage {
  // Additional fields can be added here if needed
}