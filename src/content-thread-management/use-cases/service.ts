import { IContentThread, IContentThreadEntity, IContentThreadInput, ContentThreadEntity } from "../entities";
import { BaseService } from "@/shared/utils/services/service";
import { IContentThreadRepositoryService, ContentThreadFilters, ContentThreadListOptions } from "./interfaces";

export class ContentThreadService extends BaseService<IContentThread, IContentThreadEntity> {
  constructor(
    protected readonly serviceRepository: IContentThreadRepositoryService,
  ) {
    super(ContentThreadEntity);
  }

  async create(input: IContentThreadInput): Promise<IContentThreadEntity> {
    const entity = new ContentThreadEntity(input);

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
    const updated = await this.serviceRepository.updateById(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to update content thread');
    }

    return entity;
  }

  async findById(id: string): Promise<IContentThreadEntity | null> {
    const data = await this.serviceRepository.findById(id);
    return data ? new ContentThreadEntity(data) : null;
  }

  async findByIdStrict(id: string): Promise<IContentThreadEntity> {
    const result = await this.findById(id);
    if (!result) throw new Error('Content thread not found');
    return result;
  }

  async findByCommunityId(communityId: string): Promise<IContentThreadEntity[]> {
    const threads = await this.serviceRepository.findByCommunityId(communityId);
    return threads.map(thread => new ContentThreadEntity(thread));
  }

  async findByChannelId(channelId: string): Promise<IContentThreadEntity[]> {
    const threads = await this.serviceRepository.findByChannelId(channelId);
    return threads.map(thread => new ContentThreadEntity(thread));
  }

  async findByUserId(userId: string): Promise<IContentThreadEntity[]> {
    const threads = await this.serviceRepository.findByUserId(userId);
    return threads.map(thread => new ContentThreadEntity(thread));
  }

  async findByContentId(contentId: string): Promise<IContentThreadEntity | null> {
    const thread = await this.serviceRepository.findByContentId(contentId);
    return thread ? new ContentThreadEntity(thread) : null;
  }

  async list(filters?: ContentThreadFilters, _options?: ContentThreadListOptions): Promise<IContentThreadEntity[]> {
    // Simple implementation - return filtered results
    if (filters?.communityId) {
      return this.findByCommunityId(filters.communityId);
    }
    if (filters?.channelId) {
      return this.findByChannelId(filters.channelId);
    }
    if (filters?.userId) {
      return this.findByUserId(filters.userId);
    }

    // If no specific filters, return all via communityId query (needs at least one filter)
    return [];
  }

  async delete(id: string): Promise<boolean> {
    return this.serviceRepository.deleteById(id);
  }

  async count(filters?: ContentThreadFilters): Promise<number> {
    // This would need to be implemented in the repository
    const threads = await this.list(filters);
    return threads.length;
  }
}