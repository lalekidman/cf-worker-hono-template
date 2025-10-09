import { IBaseRepository } from "@/shared/interfaces/base.repository.interface";
import { IMessage } from '../entities/interfaces';
import { MESSAGE_CONTENT_TYPES } from "@/shared/enums";
import { Connection, RelayPaginationArgs, RelayPaginationOptions } from "@/shared/utils/pagination";

export interface IMessageInput extends Pick<IMessage, 'content' | 'authorId' | 'location'> {
  contentType?: string;
  parentId?: string | null;
  organizationId?: string | null;
  channelId?: string | null;
  chatRoomId?: string | null;
  threadId?: string | null;
  metadata?: Record<string, any> | null;
  attachments?: string[];
}

export interface IMessageUpdate extends Partial<Pick<IMessage, 'content' | 'contentType' | 'metadata' | 'attachments' | 'published' | 'edited' | 'deleted' | '_v'>> {}

export interface IMessageRepositoryService extends IBaseRepository<IMessage> {
  // Location-based queries
  findByChatRoomId(chatRoomId: string): Promise<IMessage[]>;
  findByOrganizationChannel(organizationId: string, channelId: string): Promise<IMessage[]>;
  findByLocation(location: string): Promise<IMessage[]>;

  // Legacy queries (keep for backward compatibility)
  findByThreadId(threadId: string): Promise<IMessage[]>;
  findByAuthorId(authorId: string): Promise<IMessage[]>;
  findByParentId(parentId: string): Promise<IMessage[]>;
  findPublishedByThreadId(threadId: string): Promise<IMessage[]>;
  findReplies(parentId: string): Promise<IMessage[]>;

  // Relay pagination
  listRelay(
    paginationArgs: RelayPaginationArgs,
    filters?: MessageFilters,
    options?: RelayPaginationOptions
  ): Promise<Connection<IMessage>>;
}

export interface MessageFilters {
  authorId?: string;
  location?: 'organization-channel' | 'chat-room' | 'direct-message';
  organizationId?: string|null;
  channelId?: string|null;
  chatRoomId?: string|null;
  threadId?: string|null;
  parentId?: string|null;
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