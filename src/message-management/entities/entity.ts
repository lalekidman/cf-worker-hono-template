import { IMessage, IMessageEntity, IMessageEntityDependencies } from "./interfaces";
import { IEntityBaseDependencies, makeBaseEntity } from "@/shared/utils/entities";
import { MESSAGE_CONTENT_TYPES } from "@/shared/enums";

export const makeMessageEntity = (
  deps: IMessageEntityDependencies
): new(data?: Partial<IMessage>) => IMessageEntity => (
  class extends makeBaseEntity(deps) implements IMessageEntity {
    private _text: string = '';
    private _json: any = null;
    private _contentType: string = MESSAGE_CONTENT_TYPES.REGULAR.toString();
    private _edited: boolean = false;
    private _parentId: string = '';
    private _published: boolean = false;
    private _publishedAt: number = 0;
    private _authorId: string = '';
    private _threadId: string = '';
    private _deleted: boolean = false;
    private _deletedAt: number = 0;

    constructor(data?: Partial<IMessage>) {
      super(data);
      if (data) {
        const {
          text,
          json,
          contentType,
          edited,
          parentId,
          published,
          publishedAt,
          authorId,
          threadId,
          deleted,
          deletedAt,
        } = data;

        if (text !== undefined) this.text = text;
        if (json !== undefined) this.json = json;
        if (contentType !== undefined) this.contentType = contentType;
        if (edited !== undefined) this._edited = edited;
        if (parentId !== undefined) this.parentId = parentId;
        if (published !== undefined) this._published = published;
        if (publishedAt !== undefined) this._publishedAt = publishedAt;
        if (authorId !== undefined) this.authorId = authorId;
        if (threadId !== undefined) this.threadId = threadId;
        if (deleted !== undefined) this._deleted = deleted;
        if (deletedAt !== undefined) this._deletedAt = deletedAt;
      }
    }

    get text(): string {
      return this._text;
    }

    set text(value: string) {
      const sanitizedValue = deps.sanitizeText(value);
      if (!sanitizedValue) {
        this.unpublish();
      }
      this._text = sanitizedValue;
      this.markAsUpdated();
    }

    get json(): any {
      return this._json;
    }

    set json(value: any) {
      this._json = value;
      this.markAsUpdated();
    }

    get contentType(): string {
      return this._contentType;
    }

    set contentType(value: string) {
      this._contentType = value;
      this.markAsUpdated();
    }

    get edited(): boolean {
      return this._edited;
    }

    markAsEdited(): void {
      this._edited = true;
      this.markAsUpdated();
    }

    get parentId(): string {
      return this._parentId;
    }

    set parentId(value: string) {
      this._parentId = value;
      this.markAsUpdated();
    }

    get published(): boolean {
      return this._published;
    }

    get publishedAt(): number {
      return this._publishedAt;
    }

    publish(): void {
      this._published = true;
      this._publishedAt = Date.now();
      this.markAsUpdated();
    }

    unpublish(): void {
      this._published = false;
      this._publishedAt = 0;
      this.markAsUpdated();
    }

    get authorId(): string {
      return this._authorId;
    }

    set authorId(value: string) {
      if (!value) {
        throw new Error('Author ID is required');
      }
      this._authorId = value;
      this.markAsUpdated();
    }

    get threadId(): string {
      return this._threadId;
    }

    set threadId(value: string) {
      this._threadId = value;
      this.markAsUpdated();
    }

    get deleted(): boolean {
      return this._deleted;
    }

    get deletedAt(): number {
      return this._deletedAt;
    }

    delete(): void {
      this._deleted = true;
      this._deletedAt = Date.now();
      this.markAsUpdated();
    }

    restore(): void {
      this._deleted = false;
      this._deletedAt = 0;
      this.markAsUpdated();
    }

    toObject(): IMessage {
      return {
        ...super.toObject(),
        text: this.text,
        json: this.json,
        contentType: this.contentType,
        edited: this.edited,
        parentId: this.parentId,
        published: this.published,
        publishedAt: this.publishedAt,
        authorId: this.authorId,
        threadId: this.threadId,
        deleted: this.deleted,
        deletedAt: this.deletedAt,
      };
    }
  }
);