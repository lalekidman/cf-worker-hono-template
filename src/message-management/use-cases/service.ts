import { IMessage, IMessageEntity, MessageEntity } from "../entities";
import { BaseService } from "@/shared/utils/services/service";
import { IMessageInput, IMessageUpdate, IMessageRepositoryService, MessageFilters } from "./interfaces";
import { IRealTimeNotificationService, MessageNotificationData } from "@/shared/interfaces";
import { Connection, RelayPaginationArgs, RelayPaginationOptions } from "@/shared/utils/pagination";

interface NotificationOptions {
  timeout?: number;
  retryAttempts?: number;
  failSilently?: boolean;
}

type NotificationOperation = 'created' | 'updated' | 'published' | 'unpublished' | 'deleted' | 'restored';

export class MessageService extends BaseService<IMessage, IMessageEntity> {
  private readonly notificationOptions: NotificationOptions = {
    timeout: 5000,
    retryAttempts: 1,
    failSilently: true
  };

  constructor(
    protected readonly serviceRepository: IMessageRepositoryService,
    private readonly realTimeNotificationService?: IRealTimeNotificationService,
    notificationOptions?: Partial<NotificationOptions>
  ) {
    super(MessageEntity);
    if (notificationOptions) {
      this.notificationOptions = { ...this.notificationOptions, ...notificationOptions };
    }
  }

  /**
   * Generate a target ID for Durable Object routing based on message location and filters
   * @param filters Message filters containing location and ID fields
   * @returns Target ID string or null if not routable to DO
   */
  static makeTargetId(filters: MessageFilters): string | null {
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

  private toNotificationData(entity: IMessageEntity): MessageNotificationData {
    const data = entity.toObject();
    return data;
  }

  private async notifyRealTime(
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
      const notificationPromise = this.executeNotification(operation, entity, notificationData);
      
      if (this.notificationOptions.timeout) {
        await Promise.race([
          notificationPromise,
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Notification timeout')), this.notificationOptions.timeout)
          )
        ]);
      } else {
        await notificationPromise;
      }
    } catch (error) {
      await this.handleNotificationError(error, operation, entity.id, context);
    }
  }

  private async executeNotification(
    operation: NotificationOperation,
    _entity: IMessageEntity,
    notificationData: MessageNotificationData
  ): Promise<void> {
    switch (operation) {
      case 'created':
        return this.realTimeNotificationService!.notifyMessageCreated(notificationData);
      case 'updated':
        return this.realTimeNotificationService!.notifyMessageUpdated(notificationData);
      case 'published':
        return this.realTimeNotificationService!.notifyMessagePublished(notificationData);
      case 'unpublished':
        return this.realTimeNotificationService!.notifyMessageUnpublished(notificationData);
      case 'deleted':
        return this.realTimeNotificationService!.notifyMessageDeleted(notificationData);
      default:
        throw new Error(`Unknown notification operation: ${operation}`);
    }
  }

  private async handleNotificationError(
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
    console.warn('[MessageService] Notification failed:', JSON.stringify(errorInfo));

    // Optionally retry for certain error types
    if (this.notificationOptions.retryAttempts && this.notificationOptions.retryAttempts > 0) {
      // Implement retry logic here if needed
    }

    // Fail silently by default, but allow configuration to throw
    if (!this.notificationOptions.failSilently) {
      throw new Error(`Notification failed for ${operation}: ${error.message}`);
    }
  }

  async create(input: IMessageInput): Promise<IMessageEntity> {
    const entity = new MessageEntity({
      ...input,
      attachments: input.attachments || [],
    });

    // will add more here like sanitized the text or moderate the content to avoid any harmful content
    // if the content is harmful, keep it unpublished
    // if the content is not harmful, publish it
    entity.publish();

    const saved = await this.serviceRepository.insert(entity.toObject());
    if (!saved) {
      throw new Error('Failed to create message');
    }

    // Send real-time notification
    await this.notifyRealTime('created', entity);

    return entity;
  }

  async update(id: string, data: IMessageUpdate): Promise<IMessageEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    // Update entity properties
    if (data.content !== undefined) entity.content = data.content;
    if (data.contentType !== undefined) entity.contentType = data.contentType;
    if (data.metadata !== undefined) entity.metadata = data.metadata;
    if (data.attachments !== undefined) entity.attachments = data.attachments;
    if (data.published !== undefined) {
      data.published ? entity.publish() : entity.unpublish();
    }
    if (data.edited !== undefined && !data.edited) {
      entity.markAsEdited();
    }
    if (data.deleted !== undefined && !data.deleted) {
      data.deleted ? entity.delete() : entity.restore();
    }

    // Save to repository
    const updated = await this.serviceRepository.updateById(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to update message');
    }

    // Send real-time notification
    await this.notifyRealTime('updated', entity);

    return entity;
  }

  async findById(id: string): Promise<IMessageEntity | null> {
    const data = await this.serviceRepository.findById(id);
    return data ? new MessageEntity(data) : null;
  }

  async findByIdStrict(id: string): Promise<IMessageEntity> {
    const result = await this.findById(id);
    if (!result) throw new Error('Message not found');
    return result;
  }

  async markAsEdited(id: string): Promise<IMessageEntity | null> {
    return this.update(id, { edited: true });
  }

  async publish(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { published: true });
    
    // Send specific publish notification
    if (entity) {
      await this.notifyRealTime('published', entity);
    }
    
    return entity;
  }

  async unpublish(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { published: false });
    
    // Send specific unpublish notification
    if (entity) {
      await this.notifyRealTime('unpublished', entity);
    }
    
    return entity;
  }

  async softDelete(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { deleted: true });
    
    // Send specific delete notification
    if (entity) {
      await this.notifyRealTime('deleted', entity);
    }
    
    return entity;
  }

  async restore(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { deleted: false });

    // Send restore notification
    if (entity) {
      await this.notifyRealTime('restored', entity);
    }

    return entity;
  }

  async listRelay(
    paginationArgs: RelayPaginationArgs,
    filters?: MessageFilters,
    options?: RelayPaginationOptions
  ): Promise<Connection<IMessageEntity>> {
    const connection = await this.serviceRepository.listRelay(paginationArgs, filters, options);

    return {
      ...connection,
      edges: connection.edges.map(edge => ({
        ...edge,
        node: new MessageEntity(edge.node)
      }))
    };
  }
}