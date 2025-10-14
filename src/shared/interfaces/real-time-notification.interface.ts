import { IMessage } from "@/message-management/entities/interfaces";

// Abstract interface for real-time notifications - domain layer doesn't know about implementation
export interface IRealTimeNotificationService {
  notifyMessageCreated(message: MessageNotificationData): Promise<void>;
  notifyMessageUpdated(message: MessageNotificationData): Promise<void>;
  notifyMessageDeleted(message: MessageNotificationData): Promise<void>;
  notifyMessagePublished(message: MessageNotificationData): Promise<void>;
  notifyMessageUnpublished(message: MessageNotificationData): Promise<void>;
}

export interface MessageNotificationData extends IMessage {
  // Additional fields can be added here if needed
}