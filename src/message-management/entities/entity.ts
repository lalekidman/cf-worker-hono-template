import { MessageLocation, IMessage, IMessageEntity, IMessageEntityDependencies } from "./interfaces";
import { IEntityBaseDependencies, makeBaseEntity } from "@/shared/utils/entities";
import { MESSAGE_CONTENT_TYPES } from "@/shared/enums";

export const makeMessageEntity = (
  deps: IMessageEntityDependencies
): new(data?: Partial<IMessage>) => IMessageEntity => (
  class extends makeBaseEntity(deps) implements IMessageEntity {
    private _content: string = '';
    private _contentType: string = MESSAGE_CONTENT_TYPES.REGULAR.toString();
    private _edited: boolean = false;
    private _parentId: string | null = null;
    private _published: boolean = false;
    private _publishedAt: string | null = null;
    private _authorId: string = '';
    private _location: string = 'direct-message';
    private _organizationId: string | null = null;
    private _channelId: string | null = null;
    private _chatRoomId: string | null = null;
    private _threadId: string | null = null;
    private _metadata: Record<string, any> | null = null;
    private _attachments: string[] = [];
    private _deleted: boolean = false;
    private _deletedAt: string | null = null;

    constructor(data?: Partial<IMessage>) {
      super({
        ...data,
        createdBy: data?.authorId || 'system',
      });
      if (data) {
        const {
          content,
          contentType,
          edited,
          parentId,
          published,
          publishedAt,
          authorId,
          location,
          organizationId,
          channelId,
          chatRoomId,
          threadId,
          metadata,
          attachments,
          deleted,
          deletedAt,
        } = data;

        if (content !== undefined) this._content = content;
        if (contentType !== undefined) this._contentType = contentType;
        if (edited !== undefined) this._edited = edited;
        if (parentId !== undefined) this._parentId = parentId;
        if (published !== undefined) this._published = published;
        if (publishedAt !== undefined) this._publishedAt = publishedAt;
        if (authorId !== undefined) this.authorId = authorId;
        if (location !== undefined) this._location = location;
        if (organizationId !== undefined) this._organizationId = organizationId;
        if (channelId !== undefined) this._channelId = channelId;
        if (chatRoomId !== undefined) this._chatRoomId = chatRoomId;
        if (threadId !== undefined) this._threadId = threadId;
        if (metadata !== undefined) this._metadata = metadata;
        if (attachments !== undefined) this._attachments = attachments;
        if (deleted !== undefined) this._deleted = deleted;
        if (deletedAt !== undefined) this._deletedAt = deletedAt;
      }
    }

    get content(): string {
      return this._content;
    }

    set content(value: string) {
      this._content = value;
    }

    // Auto-parses JSON content based on contentType
    get parsedContent(): any {
      // Return raw string for text-based content
      if (
        this._contentType === MESSAGE_CONTENT_TYPES.REGULAR ||
        this._contentType === MESSAGE_CONTENT_TYPES.MARKDOWN ||
        this._contentType === MESSAGE_CONTENT_TYPES.SYSTEM
      ) {
        return this._content;
      }

      // Parse JSON for structured content
      try {
        return JSON.parse(this._content);
      } catch {
        return this._content; // Fallback to raw string if parse fails
      }
    }

    get contentType(): string {
      return this._contentType;
    }

    set contentType(value: string) {
      this._contentType = value;
    }

    // Content manipulation methods
    setPlainContent(text: string): void {
      const sanitizedValue = deps.sanitizeText(text);
      if (!sanitizedValue) {
        this.unpublish();
      }
      this._content = sanitizedValue;
    }

    setStructuredContent(data: object): void {
      this._content = JSON.stringify(data);
    }

    appendContent(chunk: string): void {
      this._content += chunk;
    }

    get edited(): boolean {
      return this._edited;
    }

    markAsEdited(): void {
      this._edited = true;
    }

    get parentId(): string | null {
      return this._parentId;
    }

    set parentId(value: string | null) {
      this._parentId = value;
    }

    get published(): boolean {
      return this._published;
    }

    get publishedAt(): string | null {
      return this._publishedAt;
    }

    publish(): void {
      this._published = true;
      this._publishedAt = new Date().toISOString();
    }

    unpublish(): void {
      this._published = false;
      this._publishedAt = null;
    }

    get authorId(): string {
      return this._authorId;
    }

    set authorId(value: string) {
      if (!value) {
        throw new Error('Author ID is required');
      }
      this._authorId = value;
    }

    get location(): string {
      return this._location;
    }

    set location(value: MessageLocation | string) {
      this._location = value;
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

    get chatRoomId(): string | null {
      return this._chatRoomId;
    }

    set chatRoomId(value: string | null) {
      this._chatRoomId = value;
    }

    get threadId(): string | null {
      return this._threadId;
    }

    set threadId(value: string | null) {
      this._threadId = value;
    }

    get metadata(): Record<string, any> | null {
      return this._metadata ? { ...this._metadata } : null;
    }

    set metadata(value: Record<string, any> | null) {
      this._metadata = value ? { ...value } : null;
    }

    get attachments(): string[] {
      return [...this._attachments];
    }

    set attachments(value: string[]) {
      this._attachments = [...value];
    }

    addAttachment(url: string): void {
      this._attachments.push(url);
    }

    removeAttachment(url: string): void {
      this._attachments = this._attachments.filter(a => a !== url);
    }

    get deleted(): boolean {
      return this._deleted;
    }

    get deletedAt(): string | null {
      return this._deletedAt;
    }

    delete(): void {
      this._deleted = true;
      this._deletedAt = new Date().toISOString();
    }

    restore(): void {
      this._deleted = false;
      this._deletedAt = null;
    }

    toObject(): IMessage {
      return {
        ...super.toObject(),
        content: this.content,
        contentType: this.contentType,
        edited: this.edited,
        parentId: this.parentId,
        published: this.published,
        publishedAt: this.publishedAt,
        authorId: this.authorId,
        location: this.location,
        organizationId: this.organizationId,
        channelId: this.channelId,
        chatRoomId: this.chatRoomId,
        threadId: this.threadId,
        metadata: this.metadata,
        attachments: this.attachments,
        deleted: this.deleted,
        deletedAt: this.deletedAt,
      };
    }
  }
);