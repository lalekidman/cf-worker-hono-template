import { BaseRepositoryService } from "@/shared/utils/repository/service.repository";
import { IMessage } from '@/message-management/entities/interfaces';
import { IMessageRepositoryService, MessageFilters } from '@/message-management/use-cases/interfaces';
import { DB } from '../index';
import { messageTable } from "../schemas/message.schema";
import { eq, and, desc, SQL } from 'drizzle-orm';
import { Connection, RelayPaginationArgs, RelayPaginationOptions } from '@/shared/utils/pagination';
import { RelayPagination } from '@/shared/utils/pagination/relay-pagination';

export class MessageRepositoryService extends BaseRepositoryService<IMessage> implements IMessageRepositoryService {
  constructor(db: DB) {
    super(db, messageTable);
  }

  async findByThreadId(threadId: string): Promise<IMessage[]> {
    const result = await this.db
      .select()
      .from(messageTable)
      .where(eq(messageTable.threadId, threadId))
      .orderBy(desc(messageTable.createdAt));
    
    return result.map(this.mapResult).filter(Boolean) as IMessage[];
  }

  async findByAuthorId(authorId: string): Promise<IMessage[]> {
    const result = await this.db
      .select()
      .from(messageTable)
      .where(eq(messageTable.authorId, authorId))
      .orderBy(desc(messageTable.createdAt));
    
    return result.map(this.mapResult).filter(Boolean) as IMessage[];
  }

  async findByParentId(parentId: string): Promise<IMessage[]> {
    const result = await this.db
      .select()
      .from(messageTable)
      .where(eq(messageTable.parentId, parentId))
      .orderBy(desc(messageTable.createdAt));
    
    return result.map(this.mapResult).filter(Boolean) as IMessage[];
  }

  async findPublishedByThreadId(threadId: string): Promise<IMessage[]> {
    const result = await this.db
      .select()
      .from(messageTable)
      .where(
        and(
          eq(messageTable.threadId, threadId),
          eq(messageTable.published, true),
          eq(messageTable.deleted, false)
        )
      )
      .orderBy(desc(messageTable.createdAt));
    
    return result.map(this.mapResult).filter(Boolean) as IMessage[];
  }

  async findReplies(parentId: string): Promise<IMessage[]> {
    const result = await this.db
      .select()
      .from(messageTable)
      .where(
        and(
          eq(messageTable.parentId, parentId),
          eq(messageTable.published, true),
          eq(messageTable.deleted, false)
        )
      )
      .orderBy(desc(messageTable.createdAt));

    return result.map(this.mapResult).filter(Boolean) as IMessage[];
  }

  async findByChatRoomId(chatRoomId: string): Promise<IMessage[]> {
    const result = await this.db
      .select()
      .from(messageTable)
      .where(eq(messageTable.chatRoomId, chatRoomId))
      .orderBy(desc(messageTable.createdAt));

    return result.map(this.mapResult).filter(Boolean) as IMessage[];
  }

  async findByOrganizationChannel(organizationId: string, channelId: string): Promise<IMessage[]> {
    const result = await this.db
      .select()
      .from(messageTable)
      .where(
        and(
          eq(messageTable.organizationId, organizationId),
          eq(messageTable.channelId, channelId)
        )
      )
      .orderBy(desc(messageTable.createdAt));

    return result.map(this.mapResult).filter(Boolean) as IMessage[];
  }

  async findByLocation(location: string): Promise<IMessage[]> {
    const result = await this.db
      .select()
      .from(messageTable)
      .where(eq(messageTable.location, location))
      .orderBy(desc(messageTable.createdAt));

    return result.map(this.mapResult).filter(Boolean) as IMessage[];
  }

  async listRelay(
    paginationArgs: RelayPaginationArgs,
    filters?: MessageFilters,
    options?: RelayPaginationOptions
  ): Promise<Connection<IMessage>> {
    // Build where conditions from filters
    const whereConditions: SQL[] = [];

    if (filters) {
      if (filters.location) {
        whereConditions.push(eq(messageTable.location, filters.location));
      }
      if (filters.chatRoomId) {
        whereConditions.push(eq(messageTable.chatRoomId, filters.chatRoomId));
      }
      if (filters.organizationId) {
        whereConditions.push(eq(messageTable.organizationId, filters.organizationId));
      }
      if (filters.channelId) {
        whereConditions.push(eq(messageTable.channelId, filters.channelId));
      }
      if (filters.threadId) {
        whereConditions.push(eq(messageTable.threadId, filters.threadId));
      }
      if (filters.authorId) {
        whereConditions.push(eq(messageTable.authorId, filters.authorId));
      }
      if (filters.parentId) {
        whereConditions.push(eq(messageTable.parentId, filters.parentId));
      }
      if (filters.published !== undefined) {
        whereConditions.push(eq(messageTable.published, filters.published));
      }
      if (filters.deleted !== undefined) {
        whereConditions.push(eq(messageTable.deleted, filters.deleted));
      }
    }

    // Default pagination options
    const paginationOptions: RelayPaginationOptions = {
      cursorField: 'createdAt',
      maxLimit: 100,
      defaultLimit: 20,
      includeTotalCount: true,
      ...options
    };

    const pagination = new RelayPagination(this.db, messageTable, paginationOptions);
    return pagination.paginate<IMessage>(paginationArgs, paginationOptions, whereConditions);
  }
}