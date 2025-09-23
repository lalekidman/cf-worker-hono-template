import { BaseRepositoryService } from "@/shared/utils/repository/service.repository";
import { IContentThread } from '@/content-thread-management/entities/interfaces';
import { DB } from '../index';
import { contentThreadTable } from "../schemas/content-thread.schema";
import { eq, and, desc } from 'drizzle-orm';

export interface IContentThreadRepositoryService {
  findByCommunityId(communityId: string): Promise<IContentThread[]>;
  findByChannelId(channelId: string): Promise<IContentThread[]>;
  findByUserId(userId: string): Promise<IContentThread[]>;
  findByContentId(contentId: string): Promise<IContentThread | null>;
}

export class ContentThreadRepositoryService extends BaseRepositoryService<IContentThread> implements IContentThreadRepositoryService {
  constructor(db: DB) {
    super(db, contentThreadTable);
  }

  async findByCommunityId(communityId: string): Promise<IContentThread[]> {
    const result = await this.db
      .select()
      .from(contentThreadTable)
      .where(eq(contentThreadTable.communityId, communityId))
      .orderBy(desc(contentThreadTable.createdAt));
    
    return result.map(this.mapResult).filter(Boolean) as IContentThread[];
  }

  async findByChannelId(channelId: string): Promise<IContentThread[]> {
    const result = await this.db
      .select()
      .from(contentThreadTable)
      .where(eq(contentThreadTable.channelId, channelId))
      .orderBy(desc(contentThreadTable.createdAt));
    
    return result.map(this.mapResult).filter(Boolean) as IContentThread[];
  }

  async findByUserId(userId: string): Promise<IContentThread[]> {
    const result = await this.db
      .select()
      .from(contentThreadTable)
      .where(eq(contentThreadTable.userId, userId))
      .orderBy(desc(contentThreadTable.createdAt));
    
    return result.map(this.mapResult).filter(Boolean) as IContentThread[];
  }

  async findByContentId(contentId: string): Promise<IContentThread | null> {
    const result = await this.db
      .select()
      .from(contentThreadTable)
      .where(eq(contentThreadTable.contentId, contentId))
      .limit(1);
    
    return result.length > 0 ? this.mapResult(result[0]) : null;
  }
}