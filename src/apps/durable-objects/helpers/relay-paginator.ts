import { CachedMessage, IMessage } from '../interfaces/websocket.interface';
import { CursorUtils } from './cursor-utils';

export interface RelayPaginationArgs {
  first?: number;
  after?: string;
  last?: number;
  before?: string;
  orderBy?: 'asc' | 'desc';
}

export interface MessageFilters {
  authorId?: string;
  contentType?: string;
  published?: boolean;
}

export interface PageInfo {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor: string | null;
  endCursor: string | null;
}

export interface Edge<T> {
  node: T;
  cursor: string;
}

export interface Connection<T> {
  edges: Edge<T>[];
  pageInfo: PageInfo;
  totalCount: number;
}

/**
 * Utility for implementing relay-style cursor-based pagination
 * on in-memory message collections
 */
export class RelayPaginator {
  /**
   * Apply relay pagination to a collection of messages
   * @param messages Array of cached messages
   * @param paginationArgs Pagination parameters (first, after, last, before, orderBy)
   * @param filters Optional filters (authorId, contentType, published)
   * @returns Relay connection with edges and pageInfo
   */
  static paginate(
    messages: IMessage[],
    paginationArgs: RelayPaginationArgs,
    filters?: MessageFilters
  ): Connection<IMessage> {
    const { first, after, last, before, orderBy = 'desc' } = paginationArgs;

    // Apply filters
    let filteredMessages = this.applyFilters(messages, filters);

    // Sort by createdAt
    filteredMessages.sort((a, b) => {
      return orderBy === 'asc' ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const totalCount = filteredMessages.length;

    // Apply cursor-based pagination
    let startIndex = 0;
    let endIndex = filteredMessages.length;

    // Handle 'after' cursor (forward pagination)
    if (after) {
      const cursorData = CursorUtils.decode(after);
      if (cursorData) {
        const afterIndex = filteredMessages.findIndex(
          (msg) => msg.createdAt === cursorData.createdAt.toString() && msg.id === cursorData.id
        );
        if (afterIndex !== -1) {
          startIndex = afterIndex + 1;
        }
      }
    }

    // Handle 'before' cursor (backward pagination)
    if (before) {
      const cursorData = CursorUtils.decode(before);
      if (cursorData) {
        const beforeIndex = filteredMessages.findIndex(
          (msg) => msg.createdAt === cursorData.createdAt.toString() && msg.id === cursorData.id
        );
        if (beforeIndex !== -1) {
          endIndex = beforeIndex;
        }
      }
    }

    // Apply first/last limits
    if (first !== undefined) {
      endIndex = Math.min(startIndex + first, endIndex);
    }
    if (last !== undefined) {
      startIndex = Math.max(endIndex - last, startIndex);
    }

    // Slice the array
    const paginatedMessages = filteredMessages.slice(startIndex, endIndex);

    // Build edges with cursors
    const edges: Edge<IMessage>[] = paginatedMessages.map((msg) => ({
      node: msg,
      cursor: CursorUtils.encode(new Date(msg.createdAt).getTime(), msg.id),
    }));

    // Build pageInfo
    const pageInfo: PageInfo = {
      hasNextPage: endIndex < filteredMessages.length,
      hasPreviousPage: startIndex > 0,
      startCursor: edges.length > 0 ? edges[0].cursor : null,
      endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null,
    };

    return {
      edges,
      pageInfo,
      totalCount,
    };
  }

  /**
   * Apply filters to message collection
   */
  private static applyFilters(messages: IMessage[], filters?: MessageFilters): IMessage[] {
    if (!filters) return messages;

    let filtered = messages;

    if (filters.authorId) {
      filtered = filtered.filter((msg) => msg.authorId === filters.authorId);
    }

    if (filters.contentType) {
      filtered = filtered.filter((msg) => msg.contentType === filters.contentType);
    }

    if (filters.published !== undefined) {
      filtered = filtered.filter((msg) => msg.published === filters.published);
    }

    return filtered;
  }
}
