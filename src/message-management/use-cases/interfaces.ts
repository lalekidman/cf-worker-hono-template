import { IBaseRepository } from "@/shared/utils/repository/interfaces.repository";
import { IMessage } from '../entities/interfaces';
import { MESSAGE_CONTENT_TYPES } from "@/shared/enums";

export interface IMessageInput extends Pick<IMessage, 'text' | 'authorId' | 'threadId'> {
  json?: any;
  contentType?: string;
  parentId?: string;
}

export interface IMessageUpdate extends Partial<Pick<IMessage, 'text' | 'json' | 'contentType' | 'published' | 'edited' | 'deleted' | '_v'>> {}

export interface IMessageRepositoryService extends IBaseRepository<IMessage> {
  findByThreadId(threadId: string): Promise<IMessage[]>;
  findByAuthorId(authorId: string): Promise<IMessage[]>;
  findByParentId(parentId: string): Promise<IMessage[]>;
  findPublishedByThreadId(threadId: string): Promise<IMessage[]>;
  findReplies(parentId: string): Promise<IMessage[]>;
}

export interface MessageFilters {
  authorId?: string;
  threadId?: string;
  parentId?: string;
  contentType?: MESSAGE_CONTENT_TYPES;
  published?: boolean;
  deleted?: boolean;
  search?: string;
}

export interface MessageListOptions {
  limit?: number;
  offset?: number;
  orderBy?: 'createdAt' | 'updatedAt' | 'publishedAt';
  orderDirection?: 'asc' | 'desc';
  includeDeleted?: boolean;
  includeUnpublished?: boolean;
}