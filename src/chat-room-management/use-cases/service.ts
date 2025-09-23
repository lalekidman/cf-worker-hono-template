import { IChatRoom, IChatRoomEntity, IChatRoomInput, makeChatRoomEntity, RoomType, RoomStatus } from "../entities";
import { BaseService } from "@/shared/utils/services/service";
import { 
  IChatRoomRepositoryService, 
  ChatRoomFilters, 
  ChatRoomListOptions, 
  RoomDiscoveryOptions,
  CreateRoomFromContentThreadInput 
} from "./interfaces";

export class ChatRoomService extends BaseService<IChatRoom, IChatRoomEntity> {
  constructor(
    protected readonly serviceRepository: IChatRoomRepositoryService,
  ) {
    super(makeChatRoomEntity({ generateId: () => crypto.randomUUID() }));
  }

  async create(input: IChatRoomInput): Promise<IChatRoomEntity> {
    // Create a new content thread first if not provided
    // Note: This would need integration with ContentThreadService in practice
    const entity = new this.EntityClass({
      ...input,
      contentThreadId: input.contentThreadId || crypto.randomUUID(), // Temporary - should create content thread
      participantCount: 1, // Owner starts as first participant
      status: RoomStatus.ACTIVE,
      type: input.type || RoomType.PUBLIC,
      isPrivate: input.isPrivate || false,
    });
    
    const saved = await this.serviceRepository.insert(entity.toObject());
    if (!saved) {
      throw new Error('Failed to create chat room');
    }
    
    return entity;
  }

  async createFromContentThread(input: CreateRoomFromContentThreadInput): Promise<IChatRoomEntity> {
    // Check if room already exists for this content thread
    const existingRoom = await this.serviceRepository.findByContentThreadId(input.contentThreadId);
    if (existingRoom) {
      throw new Error('Chat room already exists for this content thread');
    }

    // Note: In practice, you'd want to fetch the content thread details here
    // to get communityId, channelId, and other details
    const roomInput: IChatRoomInput = {
      name: input.name || 'Chat Room', // Would use thread title
      description: input.description,
      communityId: 'temp-community-id', // Would come from content thread
      ownerId: 'temp-owner-id', // Would come from content thread
      ...input.settings,
    };

    const entity = new this.EntityClass({
      ...roomInput,
      contentThreadId: input.contentThreadId,
      participantCount: 1,
      status: RoomStatus.ACTIVE,
    });
    
    const saved = await this.serviceRepository.insert(entity.toObject());
    if (!saved) {
      throw new Error('Failed to create chat room from content thread');
    }
    
    return entity;
  }

  async update(id: string, data: Partial<IChatRoom>): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    // Update entity properties
    if (data.name !== undefined) entity.name = data.name;
    if (data.description !== undefined) entity.description = data.description;
    if (data.type !== undefined) entity.type = data.type;
    if (data.isPrivate !== undefined) entity.isPrivate = data.isPrivate;
    if (data.settings !== undefined) entity.updateSettings(data.settings);

    // Save to repository
    const updated = await this.serviceRepository.update(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to update chat room');
    }

    return entity;
  }

  async findById(id: string): Promise<IChatRoomEntity | null> {
    const data = await this.serviceRepository.findById(id);
    return data ? new this.EntityClass(data) : null;
  }

  async findByContentThreadId(contentThreadId: string): Promise<IChatRoomEntity | null> {
    const data = await this.serviceRepository.findByContentThreadId(contentThreadId);
    return data ? new this.EntityClass(data) : null;
  }

  async findByCommunityId(communityId: string): Promise<IChatRoomEntity[]> {
    const rooms = await this.serviceRepository.findByCommunityId(communityId);
    return rooms.map(room => new this.EntityClass(room));
  }

  async findByChannelId(channelId: string): Promise<IChatRoomEntity[]> {
    const rooms = await this.serviceRepository.findByChannelId(channelId);
    return rooms.map(room => new this.EntityClass(room));
  }

  async findByOwnerId(ownerId: string): Promise<IChatRoomEntity[]> {
    const rooms = await this.serviceRepository.findByOwnerId(ownerId);
    return rooms.map(room => new this.EntityClass(room));
  }

  async searchRooms(searchTerm: string): Promise<IChatRoomEntity[]> {
    const rooms = await this.serviceRepository.searchByName(searchTerm);
    return rooms.map(room => new this.EntityClass(room));
  }

  async discoverRooms(options: RoomDiscoveryOptions = {}): Promise<IChatRoomEntity[]> {
    let rooms: IChatRoom[] = [];

    switch (options.sortBy) {
      case 'activity':
        rooms = await this.serviceRepository.findMostActiveRooms(options.limit);
        break;
      case 'recent':
        rooms = await this.serviceRepository.findRecentlyActiveRooms(options.communityId, options.limit);
        break;
      case 'participants':
        rooms = await this.serviceRepository.findMostActiveRooms(options.limit);
        break;
      default:
        if (options.communityId) {
          rooms = await this.serviceRepository.findByCommunityId(options.communityId);
        } else if (options.channelId) {
          rooms = await this.serviceRepository.findByChannelId(options.channelId);
        } else {
          rooms = await this.serviceRepository.findPublicRooms();
        }
    }

    // Filter results based on options
    if (options.onlyActive) {
      rooms = rooms.filter(room => room.status === RoomStatus.ACTIVE);
    }
    if (!options.includePrivate) {
      rooms = rooms.filter(room => !room.isPrivate);
    }

    return rooms.map(room => new this.EntityClass(room));
  }

  async archiveRoom(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.archive();
    const updated = await this.serviceRepository.update(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to archive chat room');
    }

    return entity;
  }

  async activateRoom(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.activate();
    const updated = await this.serviceRepository.update(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to activate chat room');
    }

    return entity;
  }

  async suspendRoom(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.suspend();
    const updated = await this.serviceRepository.update(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to suspend chat room');
    }

    return entity;
  }

  async updateRoomActivity(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.updateLastActivity();
    const updated = await this.serviceRepository.update(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to update room activity');
    }

    return entity;
  }

  async addParticipant(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    if (!entity.canAcceptNewParticipants()) {
      throw new Error('Room cannot accept new participants');
    }

    entity.incrementParticipantCount();
    const updated = await this.serviceRepository.update(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to add participant to room');
    }

    return entity;
  }

  async removeParticipant(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.decrementParticipantCount();
    const updated = await this.serviceRepository.update(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to remove participant from room');
    }

    return entity;
  }

  async delete(id: string): Promise<boolean> {
    // Consider implementing soft delete by archiving instead
    return this.serviceRepository.deleteById(id);
  }

  async list(filters?: ChatRoomFilters, options?: ChatRoomListOptions): Promise<IChatRoomEntity[]> {
    // This would need to be implemented with more sophisticated filtering
    // For now, return all rooms
    const rooms = await this.serviceRepository.find();
    return rooms.map(room => new this.EntityClass(room));
  }

  async count(filters?: ChatRoomFilters): Promise<number> {
    const rooms = await this.list(filters);
    return rooms.length;
  }
}