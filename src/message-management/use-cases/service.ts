import { IMessage, IMessageEntity, makeMessageEntity } from "../entities";
import { BaseService } from "@/shared/utils/services/service";
import { IMessageInput, IMessageUpdate, IMessageRepositoryService, MessageFilters, MessageListOptions } from "./interfaces";
import { IRealTimeNotificationService, MessageNotificationData } from "@/shared/interfaces";

export class MessageService extends BaseService<IMessage, IMessageEntity> {
  constructor(
    protected readonly serviceRepository: IMessageRepositoryService,
    private readonly realTimeNotificationService?: IRealTimeNotificationService,
  ) {
    super(makeMessageEntity({ 
      generateId: () => crypto.randomUUID(),
      sanitizeText: (text: string) => text.trim() // Simple sanitization - can be enhanced
    }));
  }

  private toNotificationData(entity: IMessageEntity): MessageNotificationData {
    const data = entity.toObject();
    return {
      id: data.id,
      text: data.text,
      json: data.json,
      contentType: data.contentType,
      authorId: data.authorId,
      threadId: data.threadId,
      published: data.published,
      publishedAt: data.publishedAt,
      createdAt: typeof data.createdAt === 'number' ? data.createdAt : data.createdAt.getTime(),
      updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : data.updatedAt.getTime(),
      edited: data.edited,
      deleted: data.deleted,
      parentId: data.parentId || undefined,
    };
  }

  async create(input: IMessageInput): Promise<IMessageEntity> {
    const entity = new this.EntityClass({
      ...input,
      published: false, // Messages start unpublished
      edited: false,
      deleted: false,
      publishedAt: 0,
      deletedAt: 0,
    });
    
    const saved = await this.serviceRepository.insert(entity.toObject());
    if (!saved) {
      throw new Error('Failed to create message');
    }

    // Send real-time notification
    if (this.realTimeNotificationService) {
      try {
        await this.realTimeNotificationService.notifyMessageCreated(this.toNotificationData(entity));
      } catch (error) {
        console.error('Failed to send real-time notification for message creation:', error);
        // Don't fail the operation if notification fails
      }
    }
    
    return entity;
  }

  async update(id: string, data: IMessageUpdate): Promise<IMessageEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    // Update entity properties
    if (data.text !== undefined) entity.text = data.text;
    if (data.json !== undefined) entity.json = data.json;
    if (data.contentType !== undefined) entity.contentType = data.contentType;
    if (data.published !== undefined) {
      data.published ? entity.publish() : entity.unpublish();
    }
    if (data.edited !== undefined && data.edited) {
      entity.markAsEdited();
    }
    if (data.deleted !== undefined) {
      data.deleted ? entity.delete() : entity.restore();
    }

    // Save to repository
    const updated = await this.serviceRepository.update(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to update message');
    }

    // Send real-time notification
    if (this.realTimeNotificationService) {
      try {
        await this.realTimeNotificationService.notifyMessageUpdated(this.toNotificationData(entity));
      } catch (error) {
        console.error('Failed to send real-time notification for message update:', error);
        // Don't fail the operation if notification fails
      }
    }

    return entity;
  }

  async findById(id: string): Promise<IMessageEntity | null> {
    const data = await this.serviceRepository.findById(id);
    return data ? new this.EntityClass(data) : null;
  }

  async findByIdStrict(id: string): Promise<IMessageEntity> {
    const result = await this.findById(id);
    if (!result) throw new Error('Message not found');
    return result;
  }

  async findByThreadId(threadId: string): Promise<IMessageEntity[]> {
    const messages = await this.serviceRepository.findByThreadId(threadId);
    return messages.map(message => new this.EntityClass(message));
  }

  async findByAuthorId(authorId: string): Promise<IMessageEntity[]> {
    const messages = await this.serviceRepository.findByAuthorId(authorId);
    return messages.map(message => new this.EntityClass(message));
  }

  async findByParentId(parentId: string): Promise<IMessageEntity[]> {
    const messages = await this.serviceRepository.findByParentId(parentId);
    return messages.map(message => new this.EntityClass(message));
  }

  async findPublishedByThreadId(threadId: string): Promise<IMessageEntity[]> {
    const messages = await this.serviceRepository.findPublishedByThreadId(threadId);
    return messages.map(message => new this.EntityClass(message));
  }

  async findReplies(parentId: string): Promise<IMessageEntity[]> {
    const messages = await this.serviceRepository.findReplies(parentId);
    return messages.map(message => new this.EntityClass(message));
  }

  async markAsEdited(id: string): Promise<IMessageEntity | null> {
    return this.update(id, { edited: true });
  }

  async publish(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { published: true });
    
    // Send specific publish notification
    if (entity && this.realTimeNotificationService) {
      try {
        await this.realTimeNotificationService.notifyMessagePublished(id, entity.threadId);
      } catch (error) {
        console.error('Failed to send real-time notification for message publish:', error);
      }
    }
    
    return entity;
  }

  async unpublish(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { published: false });
    
    // Send specific unpublish notification
    if (entity && this.realTimeNotificationService) {
      try {
        await this.realTimeNotificationService.notifyMessageUnpublished(id, entity.threadId);
      } catch (error) {
        console.error('Failed to send real-time notification for message unpublish:', error);
      }
    }
    
    return entity;
  }

  async softDelete(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { deleted: true });
    
    // Send specific delete notification
    if (entity && this.realTimeNotificationService) {
      try {
        await this.realTimeNotificationService.notifyMessageDeleted(id, entity.threadId);
      } catch (error) {
        console.error('Failed to send real-time notification for message delete:', error);
      }
    }
    
    return entity;
  }

  async restore(id: string): Promise<IMessageEntity | null> {
    return this.update(id, { deleted: false });
  }
}