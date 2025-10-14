import { IMessage, IMessageEntity, MessageEntity } from "../entities";
import { BaseService } from "@/shared/utils/services/service";
import { IMessageInput, IMessageUpdate, IMessageRepositoryService, MessageFilters } from "./interfaces";
import { IRealTimeNotificationService } from "@/shared/interfaces";
import { Connection, RelayPaginationArgs, RelayPaginationOptions } from "@/shared/utils/pagination";
import { MessageNotificationService, NotificationOptions } from "./message-notification.service";

export class MessageService extends BaseService<IMessage, IMessageEntity> {

  constructor(
    protected readonly serviceRepository: IMessageRepositoryService,
    public readonly notificationService: MessageNotificationService,
  ) {
    super(MessageEntity);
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
    await this.notificationService.notifyCreated(entity);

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
    await this.notificationService.notifyUpdated(entity);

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
      await this.notificationService.notifyPublished(entity);
    }

    return entity;
  }

  async unpublish(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { published: false });

    // Send specific unpublish notification
    if (entity) {
      await this.notificationService.notifyUnpublished(entity);
    }

    return entity;
  }

  async softDelete(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { deleted: true });

    // Send specific delete notification
    if (entity) {
      await this.notificationService.notifyDeleted(entity);
    }

    return entity;
  }

  async restore(id: string): Promise<IMessageEntity | null> {
    const entity = await this.update(id, { deleted: false });

    // Send restore notification
    if (entity) {
      await this.notificationService.notifyRestored(entity);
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