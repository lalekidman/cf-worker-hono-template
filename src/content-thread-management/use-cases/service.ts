import { IContentThread, IContentThreadEntity, IContentThreadInput, makeContentThreadEntity } from "../entities";
import { BaseService } from "@/shared/utils/services/service";
import { IContentThreadRepositoryService, ContentThreadFilters, ContentThreadListOptions } from "./interfaces";

export class ContentThreadService extends BaseService<IContentThread, IContentThreadEntity> {
  constructor(
    protected readonly serviceRepository: IContentThreadRepositoryService,
  ) {
    super(makeContentThreadEntity({ generateId: () => crypto.randomUUID() }));
  }

  async create(input: IContentThreadInput): Promise<IContentThreadEntity> {
    const entity = new this.EntityClass(input);
    
    const saved = await this.serviceRepository.insert(entity.toObject());
    if (!saved) {
      throw new Error('Failed to create content thread');
    }
    
    return entity;
  }

  async update(id: string, data: Partial<IContentThread>): Promise<IContentThreadEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    // Update entity properties
    if (data.title !== undefined) entity.title = data.title;
    if (data.communityId !== undefined) entity.communityId = data.communityId;
    if (data.channelId !== undefined) entity.channelId = data.channelId;
    if (data.userId !== undefined) entity.userId = data.userId;
    if (data.contentId !== undefined) entity.contentId = data.contentId;

    // Save to repository
    const updated = await this.serviceRepository.update(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to update content thread');
    }

    return entity;
  }

  async findById(id: string): Promise<IContentThreadEntity | null> {
    const data = await this.serviceRepository.findById(id);
    return data ? new this.EntityClass(data) : null;
  }

  async findByIdStrict(id: string): Promise<IContentThreadEntity> {
    const result = await this.findById(id);
    if (!result) throw new Error('Content thread not found');
    return result;
  }

  async findByCommunityId(communityId: string): Promise<IContentThreadEntity[]> {
    const threads = await this.serviceRepository.findByCommunityId(communityId);
    return threads.map(thread => new this.EntityClass(thread));
  }

  async findByChannelId(channelId: string): Promise<IContentThreadEntity[]> {
    const threads = await this.serviceRepository.findByChannelId(channelId);
    return threads.map(thread => new this.EntityClass(thread));
  }

  async findByUserId(userId: string): Promise<IContentThreadEntity[]> {
    const threads = await this.serviceRepository.findByUserId(userId);
    return threads.map(thread => new this.EntityClass(thread));
  }

  async findByContentId(contentId: string): Promise<IContentThreadEntity | null> {
    const thread = await this.serviceRepository.findByContentId(contentId);
    return thread ? new this.EntityClass(thread) : null;
  }

  async delete(id: string): Promise<boolean> {
    return this.serviceRepository.deleteById(id);
  }

  async list(filters?: ContentThreadFilters, options?: ContentThreadListOptions): Promise<IContentThreadEntity[]> {
    // This would need to be implemented based on the filters and options
    // For now, returning all threads
    const threads = await this.serviceRepository.find();
    return threads.map(thread => new this.EntityClass(thread));
  }

  async count(filters?: ContentThreadFilters): Promise<number> {
    // This would need to be implemented in the repository
    const threads = await this.list(filters);
    return threads.length;
  }
}