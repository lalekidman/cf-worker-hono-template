import { IBaseRepository } from "@/shared/interfaces/base.repository.interface";
import { IChatRoom, IChatRoomEntity, IChatRoomInput, RoomStatus } from '../entities/interfaces';

export interface IChatRoomRepositoryService extends IBaseRepository<IChatRoom> {
  findByOrganizationId(organizationId: string): Promise<IChatRoom[]>;
  findByChannelId(channelId: string): Promise<IChatRoom[]>;
  findByOwnerId(ownerId: string): Promise<IChatRoom[]>;
  findByType(type: string): Promise<IChatRoom[]>;
  findByStatus(status: string): Promise<IChatRoom[]>;
  findActiveRooms(): Promise<IChatRoom[]>;
  findPublicRooms(): Promise<IChatRoom[]>;
  findPrivateRoomsByUser(userId: string): Promise<IChatRoom[]>;
  searchByName(searchTerm: string): Promise<IChatRoom[]>;
  findMostActiveRooms(limit?: number): Promise<IChatRoom[]>;
  findRecentlyActiveRooms(organizationId?: string, limit?: number): Promise<IChatRoom[]>;
}

export interface ChatRoomFilters {
  organizationId?: string;
  channelId?: string;
  ownerId?: string;
  type?: 'organization-room' | 'direct-message';
  status?: RoomStatus;
  visibility?: 'public' | 'private';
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
  organizationId?: string;
  channelId?: string;
  includePrivate?: boolean;
  onlyActive?: boolean;
  sortBy?: 'activity' | 'participants' | 'recent' | 'alphabetical';
  limit?: number;
}

export interface CreateRoomFromContentThreadInput {
  name?: string; // Optional override for thread title
  description?: string;
  settings?: Partial<IChatRoomInput>;
}