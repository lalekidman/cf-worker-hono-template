import { IBaseRepository } from "@/shared/interfaces/general";
import { IChatRoom, IChatRoomEntity, IChatRoomInput, RoomType, RoomStatus } from '../entities/interfaces';

export interface IChatRoomRepositoryService extends IBaseRepository<IChatRoom> {
  findByCommunityId(communityId: string): Promise<IChatRoom[]>;
  findByChannelId(channelId: string): Promise<IChatRoom[]>;
  findByOwnerId(ownerId: string): Promise<IChatRoom[]>;
  findByContentThreadId(contentThreadId: string): Promise<IChatRoom | null>;
  findByType(type: string): Promise<IChatRoom[]>;
  findByStatus(status: string): Promise<IChatRoom[]>;
  findActiveRooms(): Promise<IChatRoom[]>;
  findPublicRooms(): Promise<IChatRoom[]>;
  findPrivateRoomsByUser(userId: string): Promise<IChatRoom[]>;
  searchByName(searchTerm: string): Promise<IChatRoom[]>;
  findMostActiveRooms(limit?: number): Promise<IChatRoom[]>;
  findRecentlyActiveRooms(communityId?: string, limit?: number): Promise<IChatRoom[]>;
}

export interface ChatRoomFilters {
  communityId?: string;
  channelId?: string;
  ownerId?: string;
  type?: RoomType;
  status?: RoomStatus;
  isPrivate?: boolean;
  hasActivity?: boolean;
  search?: string;
}

export interface ChatRoomListOptions {
  limit?: number;
  offset?: number;
  orderBy?: 'createdAt' | 'updatedAt' | 'lastActivityAt' | 'participantCount' | 'name';
  orderDirection?: 'asc' | 'desc';
  includeArchived?: boolean;
  includeSuspended?: boolean;
}

export interface RoomDiscoveryOptions {
  communityId?: string;
  channelId?: string;
  includePrivate?: boolean;
  onlyActive?: boolean;
  sortBy?: 'activity' | 'participants' | 'recent' | 'alphabetical';
  limit?: number;
}

export interface CreateRoomFromContentThreadInput {
  contentThreadId: string;
  name?: string; // Optional override for thread title
  description?: string;
  settings?: Partial<IChatRoomInput>;
}