import { ChatRoomEntity, IChatRoom, IChatRoomEntity, IChatRoomInput, RoomStatus } from "../entities";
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
    super(ChatRoomEntity);
  }

  async create(input: IChatRoomInput): Promise<IChatRoomEntity> {
    const defaultSettings = {
      allowGuestAccess: false,
      enableTypingIndicators: true,
      enableReadReceipts: true,
      allowFileUploads: true,
      allowLinks: true,
      enableNotifications: true,
      muteNotifications: false,
      ...input.settings
    };

    const entity = this.toEntity({
      ...input,
      participantCount: 1, // Owner starts as first participant
      status: RoomStatus.ACTIVE,
      type: input.type || 'organization-room',
      visibility: input.visibility || 'public',
      description: input.description || '',
      lastActivityAt: new Date().toISOString(),
      settings: defaultSettings,
    })!;

    // const saved = await this.serviceRepository.insert(entity.toObject());
    // if (!saved) {
    //   throw new Error('Failed to create chat room');
    // }

    // return entity;
    return new ChatRoomEntity({});
  }

  async update(id: string, data: Partial<IChatRoom>): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    // Update entity properties
    if (data.name !== undefined) entity.name = data.name;
    if (data.description !== undefined) entity.description = data.description;
    if (data.type !== undefined) entity.type = data.type;
    if (data.visibility !== undefined) entity.visibility = data.visibility;
    if (data.settings !== undefined) entity.updateSettings(data.settings);

    // Save to repository
    const updated = await this.serviceRepository.updateById(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to update chat room');
    }

    return entity;
  }

  async findById(id: string): Promise<IChatRoomEntity | null> {
    const data = await this.serviceRepository.findById(id);
    return data ? this.toEntity(data) : null;
  }

  async findByOrganizationId(organizationId: string): Promise<IChatRoomEntity[]> {
    const rooms = await this.serviceRepository.findByOrganizationId(organizationId);
    return rooms.map(room => this.toEntity(room)!);
  }

  async findByChannelId(channelId: string): Promise<IChatRoomEntity[]> {
    const rooms = await this.serviceRepository.findByChannelId(channelId);
    return rooms.map(room => this.toEntity(room)!);
  }

  async findByOwnerId(ownerId: string): Promise<IChatRoomEntity[]> {
    const rooms = await this.serviceRepository.findByOwnerId(ownerId);
    return rooms.map(room => this.toEntity(room)!);
  }

  async searchRooms(searchTerm: string): Promise<IChatRoomEntity[]> {
    const rooms = await this.serviceRepository.searchByName(searchTerm);
    return rooms.map(room => this.toEntity(room)!);
  }

  async discoverRooms(options: RoomDiscoveryOptions = {}): Promise<IChatRoomEntity[]> {
    let rooms: IChatRoom[] = [];

    switch (options.sortBy) {
      case 'activity':
        rooms = await this.serviceRepository.findMostActiveRooms(options.limit);
        break;
      case 'recent':
        rooms = await this.serviceRepository.findRecentlyActiveRooms(options.organizationId, options.limit);
        break;
      case 'participants':
        rooms = await this.serviceRepository.findMostActiveRooms(options.limit);
        break;
      default:
        if (options.organizationId) {
          rooms = await this.serviceRepository.findByOrganizationId(options.organizationId);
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
      rooms = rooms.filter(room => room.visibility === 'public');
    }

    return rooms.map(room => this.toEntity(room)!);
  }

  async archiveRoom(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.archive();
    const updated = await this.serviceRepository.updateById(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to archive chat room');
    }

    return entity;
  }

  async activateRoom(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.activate();
    const updated = await this.serviceRepository.updateById(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to activate chat room');
    }

    return entity;
  }

  async suspendRoom(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.suspend();
    const updated = await this.serviceRepository.updateById(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to suspend chat room');
    }

    return entity;
  }

  async updateRoomActivity(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.updateLastActivity();
    const updated = await this.serviceRepository.updateById(id, entity.toObject());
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
    const updated = await this.serviceRepository.updateById(id, entity.toObject());
    if (!updated) {
      throw new Error('Failed to add participant to room');
    }

    return entity;
  }

  async removeParticipant(id: string): Promise<IChatRoomEntity | null> {
    const entity = await this.findById(id);
    if (!entity) return null;

    entity.decrementParticipantCount();
    const updated = await this.serviceRepository.updateById(id, entity.toObject());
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
    return rooms.map(room => this.toEntity(room)!);
  }

  async count(filters?: ChatRoomFilters): Promise<number> {
    const rooms = await this.list(filters);
    return rooms.length;
  }
}