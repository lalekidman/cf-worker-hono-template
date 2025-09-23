import { IMessage, IMessageEntity, makeMessageEntity } from "../entities";
import { BaseService } from "@/shared/utils/services/service";
import { IMessageInput, IMessageUpdate, IMessageRepositoryService, MessageFilters, MessageListOptions } from "./interfaces";

export class MessageService extends BaseService<IMessage, IMessageEntity> {
  constructor(
    protected readonly serviceRepository: IMessageRepositoryService,
  ) {
    super(makeMessageEntity({ 
      generateId: () => crypto.randomUUID(),
      sanitizeText: (text: string) => text.trim() // Simple sanitization - can be enhanced
    }));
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
    return this.update(id, { published: true });
  }

  async unpublish(id: string): Promise<IMessageEntity | null> {
    return this.update(id, { published: false });
  }

  async softDelete(id: string): Promise<IMessageEntity | null> {
    return this.update(id, { deleted: true });
  }

  async restore(id: string): Promise<IMessageEntity | null> {
    return this.update(id, { deleted: false });
  }
}