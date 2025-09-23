import { BaseRepositoryService } from "@/shared/utils/repository/service.repository";
import { IChatRoom } from '@/chat-room-management/entities/interfaces';
import { DB } from '../index';
import { chatRoomTable } from "../schemas/chat-room.schema";
import { eq, and, desc, asc, or, like, isNull, isNotNull } from 'drizzle-orm';

export interface IChatRoomRepositoryService {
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

export class ChatRoomRepositoryService extends BaseRepositoryService<IChatRoom> implements IChatRoomRepositoryService {
  constructor(db: DB) {
    super(db, chatRoomTable);
  }

  async findByCommunityId(communityId: string): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(eq(chatRoomTable.communityId, communityId))
      .orderBy(desc(chatRoomTable.lastActivityAt));
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findByChannelId(channelId: string): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(eq(chatRoomTable.channelId, channelId))
      .orderBy(desc(chatRoomTable.lastActivityAt));
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findByOwnerId(ownerId: string): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(eq(chatRoomTable.ownerId, ownerId))
      .orderBy(desc(chatRoomTable.createdAt));
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findByContentThreadId(contentThreadId: string): Promise<IChatRoom | null> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(eq(chatRoomTable.contentThreadId, contentThreadId))
      .limit(1);
    
    return result.length > 0 ? this.mapResult(result[0]) : null;
  }

  async findByType(type: string): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(eq(chatRoomTable.type, type))
      .orderBy(desc(chatRoomTable.lastActivityAt));
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findByStatus(status: string): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(eq(chatRoomTable.status, status))
      .orderBy(desc(chatRoomTable.lastActivityAt));
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findActiveRooms(): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(eq(chatRoomTable.status, 'active'))
      .orderBy(desc(chatRoomTable.lastActivityAt));
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findPublicRooms(): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(
        and(
          eq(chatRoomTable.status, 'active'),
          eq(chatRoomTable.isPrivate, false)
        )
      )
      .orderBy(desc(chatRoomTable.lastActivityAt));
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findPrivateRoomsByUser(userId: string): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(
        and(
          eq(chatRoomTable.status, 'active'),
          eq(chatRoomTable.isPrivate, true),
          eq(chatRoomTable.ownerId, userId) // You might want to extend this to check participants
        )
      )
      .orderBy(desc(chatRoomTable.lastActivityAt));
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async searchByName(searchTerm: string): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(
        and(
          eq(chatRoomTable.status, 'active'),
          or(
            like(chatRoomTable.name, `%${searchTerm}%`),
            like(chatRoomTable.description, `%${searchTerm}%`)
          )
        )
      )
      .orderBy(desc(chatRoomTable.lastActivityAt));
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findMostActiveRooms(limit: number = 20): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(
        and(
          eq(chatRoomTable.status, 'active'),
          eq(chatRoomTable.isPrivate, false)
        )
      )
      .orderBy(desc(chatRoomTable.participantCount), desc(chatRoomTable.lastActivityAt))
      .limit(limit);
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findRecentlyActiveRooms(communityId?: string, limit: number = 50): Promise<IChatRoom[]> {
    const whereConditions = [
      eq(chatRoomTable.status, 'active'),
      isNotNull(chatRoomTable.lastActivityAt)
    ];

    if (communityId) {
      whereConditions.push(eq(chatRoomTable.communityId, communityId));
    }

    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(and(...whereConditions))
      .orderBy(desc(chatRoomTable.lastActivityAt))
      .limit(limit);
    
    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }
}