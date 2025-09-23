import { BaseRepositoryService } from "@/shared/utils/repository/service.repository";
import { IMessage } from '@/message-management/entities/interfaces';
import { DB } from '../index';
import { messageTable } from "../schemas/message.schema";
import { eq, and, desc } from 'drizzle-orm';

export interface IMessageRepositoryService {
  findByThreadId(threadId: string): Promise<IMessage[]>;
  findByAuthorId(authorId: string): Promise<IMessage[]>;
  findByParentId(parentId: string): Promise<IMessage[]>;
  findPublishedByThreadId(threadId: string): Promise<IMessage[]>;
  findReplies(parentId: string): Promise<IMessage[]>;
}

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
}