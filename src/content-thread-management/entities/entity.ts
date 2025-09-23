import { IContentThread, IContentThreadEntity } from "./interfaces";
import { IEntityBaseDependencies, makeBaseEntity } from "@/shared/utils/entities";

export const makeContentThreadEntity = (
  deps: IEntityBaseDependencies
): new(data?: Partial<IContentThread>) => IContentThreadEntity => (
  class extends makeBaseEntity(deps) implements IContentThreadEntity {
    private _title: string = '';
    private _channelId: string = '';
    private _communityId: string = '';
    private _userId: string = '';
    private _contentId?: string;

    constructor(data?: Partial<IContentThread>) {
      super(data);
      if (data) {
        const {
          title,
          channelId,
          communityId,
          userId,
          contentId,
        } = data;

        if (title !== undefined) this.title = title;
        if (channelId !== undefined) this.channelId = channelId;
        if (communityId !== undefined) this.communityId = communityId;
        if (userId !== undefined) this.userId = userId;
        if (contentId !== undefined) this.contentId = contentId;
      }
    }

    get title(): string {
      return this._title;
    }

    set title(value: string) {
      this._title = value;
      this.markAsUpdated();
    }

    get channelId(): string {
      return this._channelId;
    }

    set channelId(value: string) {
      if (!value) {
        throw new Error('Channel ID is required');
      }
      this._channelId = value;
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

    get userId(): string {
      return this._userId;
    }

    set userId(value: string) {
      if (!value) {
        throw new Error('User ID is required');
      }
      this._userId = value;
      this.markAsUpdated();
    }

    get contentId(): string | undefined {
      return this._contentId;
    }

    set contentId(value: string | undefined) {
      this._contentId = value;
      this.markAsUpdated();
    }

    toObject(): IContentThread {
      return {
        ...super.toObject(),
        title: this.title,
        channelId: this.channelId,
        communityId: this.communityId,
        userId: this.userId,
        contentId: this.contentId,
      };
    }
  }
);