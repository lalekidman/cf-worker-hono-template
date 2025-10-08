import { IEntityBaseProperties, IEntityMethodBaseProperties } from "@/shared/utils/entities";

export enum RoomType {
  PUBLIC = 'public',
  PRIVATE = 'private',
  DIRECT_MESSAGE = 'direct-message',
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
  description: string;
  organizationId: string | null; // Required for organization-room, null for direct-message
  channelId: string | null; // Optional for organization-room, null for direct-message
  ownerId: string;
  type: 'organization-room' | 'direct-message';
  status: RoomStatus;
  visibility: 'public' | 'private'; // Access control: public or private
  settings: IRoomSettings;
  participantCount: number;
  lastActivityAt: string; // ISO Date format
}

export interface IChatRoomEntity extends IEntityMethodBaseProperties<IChatRoom> {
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

export interface IChatRoomInput extends Pick<IChatRoom, 'name' | 'ownerId'> {
  organizationId?: string | null;
  description?: string;
  channelId?: string | null;
  type?: 'organization-room' | 'direct-message';
  visibility?: 'public' | 'private';
  settings?: Partial<IRoomSettings>;
}