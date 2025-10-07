import { IChatRoom, IChatRoomEntity, RoomType, RoomStatus, IRoomSettings } from "./interfaces";
import { IEntityBaseDependencies, makeBaseEntity } from "@/shared/utils/entities";

export const makeChatRoomEntity = (
  deps: IEntityBaseDependencies
): new(data?: Partial<IChatRoom>) => IChatRoomEntity => (
  class extends makeBaseEntity(deps) implements IChatRoomEntity {
    private _name: string = '';
    private _description: string = '';
    private _organizationId: string | null = null;
    private _channelId: string | null = null;
    private _ownerId: string = '';
    private _type: 'organization-room' | 'direct-message' = 'organization-room';
    private _status: RoomStatus = RoomStatus.ACTIVE;
    private _visibility: 'public' | 'private' = 'public';
    private _settings: IRoomSettings = {
      allowGuestAccess: false,
      enableTypingIndicators: true,
      enableReadReceipts: true,
      allowFileUploads: true,
      allowLinks: true,
      enableNotifications: true,
      muteNotifications: false,
    };
    private _participantCount: number = 0;
    private _lastActivityAt: string = new Date().toISOString();

    constructor(data?: Partial<IChatRoom>) {
      super(data);
      if (data) {
        const {
          name,
          description,
          organizationId,
          channelId,
          ownerId,
          type,
          status,
          visibility,
          settings,
          participantCount,
          lastActivityAt,
        } = data;

        if (name !== undefined) this.name = name;
        if (description !== undefined) this.description = description;
        if (organizationId !== undefined) this._organizationId = organizationId;
        if (channelId !== undefined) this._channelId = channelId;
        if (ownerId !== undefined) this.ownerId = ownerId;
        if (type !== undefined) this._type = type;
        if (status !== undefined) this._status = status;
        if (visibility !== undefined) this._visibility = visibility;
        if (settings !== undefined) this._settings = { ...this._settings, ...settings };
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
    }

    get description(): string {
      return this._description;
    }

    set description(value: string) {
      this._description = value?.trim() || '';
      this.update();
    }

    get organizationId(): string | null {
      return this._organizationId;
    }

    set organizationId(value: string | null) {
      this._organizationId = value;
    }

    get channelId(): string | null {
      return this._channelId;
    }

    set channelId(value: string | null) {
      this._channelId = value;
    }

    get ownerId(): string {
      return this._ownerId;
    }

    set ownerId(value: string) {
      if (!value) {
        throw new Error('Owner ID is required');
      }
      this._ownerId = value;
    }

    get type(): 'organization-room' | 'direct-message' {
      return this._type;
    }

    set type(value: 'organization-room' | 'direct-message') {
      this._type = value;
    }

    get status(): RoomStatus {
      return this._status;
    }

    set status(value: RoomStatus) {
      this._status = value;
    }

    get visibility(): 'public' | 'private' {
      return this._visibility;
    }

    set visibility(value: 'public' | 'private') {
      this._visibility = value;
    }

    get settings(): IRoomSettings {
      return { ...this._settings };
    }

    set settings(value: IRoomSettings) {
      this._settings = { ...value };
    }

    get participantCount(): number {
      return this._participantCount;
    }

    set participantCount(value: number) {
      this._participantCount = Math.max(0, value);
    }

    get lastActivityAt(): string {
      return this._lastActivityAt;
    }

    set lastActivityAt(value: string) {
      this._lastActivityAt = value;
    }

    // Business methods
    archive(): void {
      this._status = RoomStatus.ARCHIVED;
    }

    activate(): void {
      this._status = RoomStatus.ACTIVE;
    }

    suspend(): void {
      this._status = RoomStatus.SUSPENDED;
    }

    updateSettings(settings: Partial<IRoomSettings>): void {
      this._settings = { ...this._settings, ...settings };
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
      this._lastActivityAt = new Date().toISOString();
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
        organizationId: this.organizationId,
        channelId: this.channelId,
        ownerId: this.ownerId,
        type: this.type,
        status: this.status,
        visibility: this.visibility,
        settings: this.settings,
        participantCount: this.participantCount,
        lastActivityAt: this.lastActivityAt,
      };
    }
  }
);