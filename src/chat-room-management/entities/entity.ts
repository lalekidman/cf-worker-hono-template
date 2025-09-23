import { IChatRoom, IChatRoomEntity, RoomType, RoomStatus, IRoomSettings } from "./interfaces";
import { IEntityBaseDependencies, makeBaseEntity } from "@/shared/utils/entities";

const defaultRoomSettings: IRoomSettings = {
  allowGuestAccess: false,
  enableTypingIndicators: true,
  enableReadReceipts: true,
  allowFileUploads: true,
  allowLinks: true,
  enableNotifications: true,
  muteNotifications: false,
};

export const makeChatRoomEntity = (
  deps: IEntityBaseDependencies
): new(data?: Partial<IChatRoom>) => IChatRoomEntity => (
  class extends makeBaseEntity(deps) implements IChatRoomEntity {
    private _name: string = '';
    private _description?: string;
    private _contentThreadId: string = '';
    private _communityId: string = '';
    private _channelId?: string;
    private _ownerId: string = '';
    private _type: RoomType = RoomType.PUBLIC;
    private _status: RoomStatus = RoomStatus.ACTIVE;
    private _isPrivate: boolean = false;
    private _settings: IRoomSettings = { ...defaultRoomSettings };
    private _participantCount: number = 0;
    private _lastActivityAt?: Date;

    constructor(data?: Partial<IChatRoom>) {
      super(data);
      if (data) {
        const {
          name,
          description,
          contentThreadId,
          communityId,
          channelId,
          ownerId,
          type,
          status,
          isPrivate,
          settings,
          participantCount,
          lastActivityAt,
        } = data;

        if (name !== undefined) this.name = name;
        if (description !== undefined) this.description = description;
        if (contentThreadId !== undefined) this.contentThreadId = contentThreadId;
        if (communityId !== undefined) this.communityId = communityId;
        if (channelId !== undefined) this.channelId = channelId;
        if (ownerId !== undefined) this.ownerId = ownerId;
        if (type !== undefined) this._type = type;
        if (status !== undefined) this._status = status;
        if (isPrivate !== undefined) this._isPrivate = isPrivate;
        if (settings !== undefined) this._settings = { ...defaultRoomSettings, ...settings };
        if (participantCount !== undefined) this._participantCount = participantCount;
        if (lastActivityAt !== undefined) this._lastActivityAt = lastActivityAt;
      }
    }

    get name(): string {
      return this._name;
    }

    set name(value: string) {
      if (!value.trim()) {
        throw new Error('Room name is required');
      }
      this._name = value.trim();
      this.markAsUpdated();
    }

    get description(): string | undefined {
      return this._description;
    }

    set description(value: string | undefined) {
      this._description = value?.trim();
      this.markAsUpdated();
    }

    get contentThreadId(): string {
      return this._contentThreadId;
    }

    set contentThreadId(value: string) {
      if (!value) {
        throw new Error('Content thread ID is required');
      }
      this._contentThreadId = value;
      this.markAsUpdated();
    }

    get communityId(): string {
      return this._communityId;
    }

    set communityId(value: string) {
      if (!value) {
        throw new Error('Community ID is required');
      }
      this._communityId = value;
      this.markAsUpdated();
    }

    get channelId(): string | undefined {
      return this._channelId;
    }

    set channelId(value: string | undefined) {
      this._channelId = value;
      this.markAsUpdated();
    }

    get ownerId(): string {
      return this._ownerId;
    }

    set ownerId(value: string) {
      if (!value) {
        throw new Error('Owner ID is required');
      }
      this._ownerId = value;
      this.markAsUpdated();
    }

    get type(): RoomType {
      return this._type;
    }

    set type(value: RoomType) {
      this._type = value;
      this.markAsUpdated();
    }

    get status(): RoomStatus {
      return this._status;
    }

    set status(value: RoomStatus) {
      this._status = value;
      this.markAsUpdated();
    }

    get isPrivate(): boolean {
      return this._isPrivate;
    }

    set isPrivate(value: boolean) {
      this._isPrivate = value;
      this.markAsUpdated();
    }

    get settings(): IRoomSettings {
      return { ...this._settings };
    }

    set settings(value: IRoomSettings) {
      this._settings = { ...value };
      this.markAsUpdated();
    }

    get participantCount(): number {
      return this._participantCount;
    }

    set participantCount(value: number) {
      this._participantCount = Math.max(0, value);
      this.markAsUpdated();
    }

    get lastActivityAt(): Date | undefined {
      return this._lastActivityAt;
    }

    set lastActivityAt(value: Date | undefined) {
      this._lastActivityAt = value;
      this.markAsUpdated();
    }

    // Business methods
    archive(): void {
      this._status = RoomStatus.ARCHIVED;
      this.markAsUpdated();
    }

    activate(): void {
      this._status = RoomStatus.ACTIVE;
      this.markAsUpdated();
    }

    suspend(): void {
      this._status = RoomStatus.SUSPENDED;
      this.markAsUpdated();
    }

    updateSettings(settings: Partial<IRoomSettings>): void {
      this._settings = { ...this._settings, ...settings };
      this.markAsUpdated();
    }

    incrementParticipantCount(): void {
      this._participantCount += 1;
      this.updateLastActivity();
    }

    decrementParticipantCount(): void {
      this._participantCount = Math.max(0, this._participantCount - 1);
      this.updateLastActivity();
    }

    updateLastActivity(): void {
      this._lastActivityAt = new Date();
      this.markAsUpdated();
    }

    isAccessible(): boolean {
      return this._status === RoomStatus.ACTIVE;
    }

    canAcceptNewParticipants(): boolean {
      if (!this.isAccessible()) return false;
      if (!this._settings.maxParticipants) return true;
      return this._participantCount < this._settings.maxParticipants;
    }

    toObject(): IChatRoom {
      return {
        ...super.toObject(),
        name: this.name,
        description: this.description,
        contentThreadId: this.contentThreadId,
        communityId: this.communityId,
        channelId: this.channelId,
        ownerId: this.ownerId,
        type: this.type,
        status: this.status,
        isPrivate: this.isPrivate,
        settings: this.settings,
        participantCount: this.participantCount,
        lastActivityAt: this.lastActivityAt,
      };
    }
  }
);