import { Context } from 'hono';
import { IRealTimeNotificationService, MessageNotificationData } from '@/shared/interfaces';

export class DurableObjectNotificationService implements IRealTimeNotificationService {
  constructor(
    private readonly context: Context
  ) {}

  /**
   * Generate a target ID for Durable Object routing based on message location and filters
   * @param filters Message filters containing location and ID fields
   * @returns Target ID string or null if not routable to DO
   */
  private makeTargetId(filters: MessageNotificationData): string | null {
    if (filters.location === 'organization-channel' && filters.organizationId && filters.channelId) {
      // For organization-channel: organizationId::channelId
      return `${filters.location}::${filters.organizationId}::${filters.channelId}`;
    } else if (filters.location === 'chat-room' && filters.chatRoomId) {
      // For chat-room: chatRoomId
      return `${filters.location}::${filters.chatRoomId}`;
    } else if (filters.location === 'direct-message' && filters.threadId) {
      // For direct-message: threadId
      return `${filters.location}::${filters.threadId}`;
    } else if (filters.chatRoomId) {
      // Backward compatibility: if only chatRoomId is provided without location
      return `${filters.location}::${filters.chatRoomId}`;
    } else if (filters.threadId) {
      // Backward compatibility: if only threadId is provided without location
      return `${filters.location}::${filters.threadId}`;
    }

    return null;
  }

  async notifyMessageCreated(message: MessageNotificationData): Promise<void> {
    // Determine target ID based on location
    const targetId = this.makeTargetId(message);
    if (!targetId) return;

    await this.sendNotificationToDO(targetId, {
      type: 'message_created',
      data: message
    });
  }

  async notifyMessageUpdated(message: MessageNotificationData): Promise<void> {
    // Determine target ID based on location
    const targetId = this.makeTargetId(message);
    if (!targetId) return;

    await this.sendNotificationToDO(targetId, {
      type: 'message_updated',
      data: message
    });
  }

  async notifyMessageDeleted(message: MessageNotificationData): Promise<void> {
    const targetId = this.makeTargetId(message);
    if (!targetId) return;
    await this.sendNotificationToDO(targetId, {
      type: 'message_deleted',
      data: message
    });
  }

  async notifyMessagePublished(message: MessageNotificationData): Promise<void> {
    const targetId = this.makeTargetId(message);
    if (!targetId) return;

    await this.sendNotificationToDO(targetId, {
      type: 'message_published',
      data: message
    });
  }

  async notifyMessageUnpublished(message: MessageNotificationData): Promise<void> {
    const targetId = this.makeTargetId(message);
    if (!targetId) return;

    await this.sendNotificationToDO(targetId, {
      type: 'message_unpublished',
      data: message
    });
  }

  
  private async sendNotificationToDO(id: string, notification: any): Promise<void> {
    try {
      // Get the Durable Object instance for this thread
      
      const durableObjectId = this.context.env.MESSAGE_ROOM_DO.idFromName(id);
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