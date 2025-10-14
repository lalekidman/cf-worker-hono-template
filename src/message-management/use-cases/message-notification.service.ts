import { IMessageEntity } from "../entities";
import { IRealTimeNotificationService, MessageNotificationData } from "@/shared/interfaces";
import { MessageFilters } from "../validations";

export interface NotificationOptions {
  timeout?: number;
  retryAttempts?: number;
  failSilently?: boolean;
}

export type NotificationOperation = 'created' | 'updated' | 'published' | 'unpublished' | 'deleted' | 'restored';

/**
 * Service responsible for handling all message-related real-time notifications
 * and WebSocket communications. Extracted from MessageService to maintain
 * separation of concerns.
 */
export class MessageNotificationService {
  private readonly options: NotificationOptions;

  constructor(
    private readonly realTimeNotificationService?: IRealTimeNotificationService,
    options?: Partial<NotificationOptions>
  ) {
    this.options = {
      timeout: 5000,
      retryAttempts: 1,
      failSilently: true,
      ...options
    };
  }
 /**
   * Generate a target ID for Durable Object routing based on message location and filters
   * @param filters Message filters containing location and ID fields
   * @returns Target ID string or null if not routable to DO
   */
  public makeTargetId(filters: MessageFilters): string | null {
    if (filters.location === 'organization-channel' && filters.organizationId) {
      if (filters.channelId) {
        return `${filters.location}::${filters.organizationId}::${filters.channelId}`;
      } else {
        return `${filters.location}::${filters.organizationId}`;
      }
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
  /**
   * Main entry point for sending real-time notifications
   */
  async notify(
    operation: NotificationOperation,
    entity: IMessageEntity,
    additionalContext?: Record<string, any>
  ): Promise<void> {
    if (!this.realTimeNotificationService) {
      return;
    }

    const notificationData = this.toNotificationData(entity);
    const context = { operation, timestamp: Date.now(), ...additionalContext };

    try {
      const notificationPromise = this.executeNotification(operation, notificationData);

      if (this.options.timeout) {
        await Promise.race([
          notificationPromise,
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Notification timeout')), this.options.timeout)
          )
        ]);
      } else {
        await notificationPromise;
      }
    } catch (error) {
      await this.handleError(error, operation, entity.id, context);
    }
  }

  /**
   * Notify message creation
   */
  async notifyCreated(entity: IMessageEntity, context?: Record<string, any>): Promise<void> {
    await this.notify('created', entity, context);
  }

  /**
   * Notify message update
   */
  async notifyUpdated(entity: IMessageEntity, context?: Record<string, any>): Promise<void> {
    await this.notify('updated', entity, context);
  }

  /**
   * Notify message published
   */
  async notifyPublished(entity: IMessageEntity, context?: Record<string, any>): Promise<void> {
    await this.notify('published', entity, context);
  }

  /**
   * Notify message unpublished
   */
  async notifyUnpublished(entity: IMessageEntity, context?: Record<string, any>): Promise<void> {
    await this.notify('unpublished', entity, context);
  }

  /**
   * Notify message deleted
   */
  async notifyDeleted(entity: IMessageEntity, context?: Record<string, any>): Promise<void> {
    await this.notify('deleted', entity, context);
  }

  /**
   * Notify message restored
   */
  async notifyRestored(entity: IMessageEntity, context?: Record<string, any>): Promise<void> {
    await this.notify('restored', entity, context);
  }

  /**
   * Convert message entity to notification data format
   */
  private toNotificationData(entity: IMessageEntity): MessageNotificationData {
    return entity.toObject();
  }

  /**
   * Execute the actual notification based on operation type
   */
  private async executeNotification(
    operation: NotificationOperation,
    notificationData: MessageNotificationData
  ): Promise<void> {
    if (!this.realTimeNotificationService) {
      return;
    }

    switch (operation) {
      case 'created':
        return this.realTimeNotificationService.notifyMessageCreated(notificationData);
      case 'updated':
        return this.realTimeNotificationService.notifyMessageUpdated(notificationData);
      case 'published':
        return this.realTimeNotificationService.notifyMessagePublished(notificationData);
      case 'unpublished':
        return this.realTimeNotificationService.notifyMessageUnpublished(notificationData);
      case 'deleted':
        return this.realTimeNotificationService.notifyMessageDeleted(notificationData);
      case 'restored':
        // For now, treat restored as updated until interface is extended
        return this.realTimeNotificationService.notifyMessageUpdated(notificationData);
      default:
        throw new Error(`Unknown notification operation: ${operation}`);
    }
  }

  /**
   * Handle notification errors with structured logging and retry logic
   */
  private async handleError(
    error: any,
    operation: NotificationOperation,
    messageId: string,
    context: Record<string, any>
  ): Promise<void> {
    const errorInfo = {
      operation,
      messageId,
      error: error.message || 'Unknown notification error',
      context,
      timestamp: new Date().toISOString()
    };

    // Structured logging instead of console.error
    console.warn('[MessageNotificationService] Notification failed:', JSON.stringify(errorInfo));

    // Optionally retry for certain error types
    if (this.options.retryAttempts && this.options.retryAttempts > 0) {
      // Implement retry logic here if needed
      // For now, just log the intent
      console.warn(`[MessageNotificationService] Retry logic not yet implemented. Retry attempts configured: ${this.options.retryAttempts}`);
    }

    // Fail silently by default, but allow configuration to throw
    if (!this.options.failSilently) {
      throw new Error(`Notification failed for ${operation}: ${error.message}`);
    }
  }

  /**
   * Check if notification service is available
   */
  isAvailable(): boolean {
    return !!this.realTimeNotificationService;
  }

  /**
   * Update notification options dynamically
   */
  updateOptions(options: Partial<NotificationOptions>): void {
    Object.assign(this.options, options);
  }
}
