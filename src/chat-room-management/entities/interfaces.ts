import { IEntityBaseProperties, IEntityMethodBaseProperties } from "@/shared/utils/entities";

export enum RoomType {
  PUBLIC = 'public',
  PRIVATE = 'private',
  DIRECT_MESSAGE = 'direct_message',
  GROUP = 'group'
}

export enum RoomStatus {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
  SUSPENDED = 'suspended'
}

export interface IRoomSettings {
  maxParticipants?: number;
  allowGuestAccess: boolean;
  enableTypingIndicators: boolean;
  enableReadReceipts: boolean;
  messageRetentionDays?: number;
  allowFileUploads: boolean;
  allowLinks: boolean;
  enableNotifications: boolean;
  muteNotifications: boolean;
}

export interface IChatRoom extends IEntityBaseProperties {
  name: string;
  description?: string;
  contentThreadId: string; // Links to content thread which provides threadId for DO
  communityId: string;
  channelId?: string;
  ownerId: string;
  type: RoomType;
  status: RoomStatus;
  isPrivate: boolean;
  settings: IRoomSettings;
  participantCount: number;
  lastActivityAt?: Date;
}

export interface IChatRoomEntity extends IEntityMethodBaseProperties<IChatRoom> {
  name: string;
  description?: string;
  contentThreadId: string;
  communityId: string;
  channelId?: string;
  ownerId: string;
  type: RoomType;
  status: RoomStatus;
  isPrivate: boolean;
  settings: IRoomSettings;
  participantCount: number;
  lastActivityAt?: Date;

  // Business methods
  archive(): void;
  activate(): void;
  suspend(): void;
  updateSettings(settings: Partial<IRoomSettings>): void;
  incrementParticipantCount(): void;
  decrementParticipantCount(): void;
  updateLastActivity(): void;
  isAccessible(): boolean;
  canAcceptNewParticipants(): boolean;
}

export interface IChatRoomInput extends Pick<IChatRoom, 'name' | 'communityId' | 'ownerId'> {
  description?: string;
  channelId?: string;
  type?: RoomType;
  isPrivate?: boolean;
  settings?: Partial<IRoomSettings>;
}