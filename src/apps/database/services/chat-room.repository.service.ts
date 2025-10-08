import { BaseRepositoryService } from "@/shared/utils/repository/service.repository";
import { IChatRoom } from '@/chat-room-management/entities/interfaces';
import { DB } from '../index';
import { chatRoomTable } from "../schemas/chat-room.schema";
import { eq, and, desc, asc, or, like, isNull, isNotNull } from 'drizzle-orm';

export interface IChatRoomRepositoryService {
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

export class ChatRoomRepositoryService extends BaseRepositoryService<IChatRoom> implements IChatRoomRepositoryService {
  constructor(db: DB) {
    super(db, chatRoomTable);
  }

  async findByOrganizationId(organizationId: string): Promise<IChatRoom[]> {
    const result = await this.db
      .select()
      .from(chatRoomTable)
      .where(eq(chatRoomTable.organizationId, organizationId))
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
          eq(chatRoomTable.visibility, 'public')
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
          eq(chatRoomTable.visibility, 'private'),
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
          eq(chatRoomTable.visibility, 'public')
        )
      )
      .orderBy(desc(chatRoomTable.participantCount), desc(chatRoomTable.lastActivityAt))
      .limit(limit);

    return result.map(this.mapResult).filter(Boolean) as IChatRoom[];
  }

  async findRecentlyActiveRooms(organizationId?: string, limit: number = 50): Promise<IChatRoom[]> {
    const whereConditions = [
      eq(chatRoomTable.status, 'active'),
      isNotNull(chatRoomTable.lastActivityAt)
    ];

    if (organizationId) {
      whereConditions.push(eq(chatRoomTable.organizationId, organizationId));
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