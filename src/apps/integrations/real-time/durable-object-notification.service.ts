import { Context } from 'hono';
import { IRealTimeNotificationService, MessageNotificationData } from '@/shared/interfaces';

export class DurableObjectNotificationService implements IRealTimeNotificationService {
  constructor(private readonly context: Context) {}

  async notifyMessageCreated(message: MessageNotificationData): Promise<void> {
    // Determine target ID based on location
    const targetId = message.chatRoomId || message.channelId || message.threadId;
    if (!targetId) return;

    await this.sendNotificationToDO(targetId, {
      type: 'message_created',
      data: message
    });
  }

  async notifyMessageUpdated(message: MessageNotificationData): Promise<void> {
    // Determine target ID based on location
    const targetId = message.chatRoomId || message.channelId || message.threadId;
    if (!targetId) return;

    await this.sendNotificationToDO(targetId, {
      type: 'message_updated',
      data: message
    });
  }

  async notifyMessageDeleted(messageId: string, threadId: string): Promise<void> {
    await this.sendNotificationToDO(threadId, {
      type: 'message_deleted',
      data: { messageId, threadId }
    });
  }

  async notifyMessagePublished(messageId: string, threadId: string): Promise<void> {
    await this.sendNotificationToDO(threadId, {
      type: 'message_published',
      data: { messageId, threadId }
    });
  }

  async notifyMessageUnpublished(messageId: string, threadId: string): Promise<void> {
    await this.sendNotificationToDO(threadId, {
      type: 'message_unpublished',
      data: { messageId, threadId }
    });
  }

  private async sendNotificationToDO(threadId: string, notification: any): Promise<void> {
    try {
      // Get the Durable Object instance for this thread
      const durableObjectId = this.context.env.MESSAGE_ROOM_DO.idFromName(threadId);
      const durableObject = this.context.env.MESSAGE_ROOM_DO.get(durableObjectId);

      // Send notification to the Durable Object
      const response = await durableObject.fetch('http://do/notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(notification)
      });

      if (!response.ok) {
        console.error('Failed to send notification to Durable Object:', await response.text());
      }
    } catch (error) {
      console.error('Error sending notification to Durable Object:', error);
      // Don't throw - we don't want to fail the main operation if real-time notification fails
    }
  }
}