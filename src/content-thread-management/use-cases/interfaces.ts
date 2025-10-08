import { IBaseRepository } from "@/shared/interfaces/base.repository.interface";
import { IContentThread, IContentThreadEntity, IContentThreadInput } from '../entities/interfaces';

export interface IContentThreadRepositoryService extends IBaseRepository<IContentThread> {
  findByCommunityId(communityId: string): Promise<IContentThread[]>;
  findByChannelId(channelId: string): Promise<IContentThread[]>;
  findByUserId(userId: string): Promise<IContentThread[]>;
  findByContentId(contentId: string): Promise<IContentThread | null>;
}

export interface ContentThreadFilters {
  communityId?: string;
  channelId?: string;
  userId?: string;
  contentId?: string;
}

export interface ContentThreadListOptions {
  limit?: number;
  offset?: number;
  orderBy?: 'createdAt' | 'updatedAt';
  orderDirection?: 'asc' | 'desc';
}