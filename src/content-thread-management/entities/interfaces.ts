import { IEntityBaseProperties, IEntityMethodBaseProperties } from "@/shared/utils/entities";

export interface IContentThread extends IEntityBaseProperties {
  title: string;
  communityId: string;
  channelId: string;
  userId: string;
  contentId?: string;
}

export interface IContentThreadEntity extends IEntityMethodBaseProperties<IContentThread> {
  title: string;
  communityId: string;
  channelId: string;
  userId: string;
  contentId?: string;
}

export interface IContentThreadInput extends Pick<IContentThread, 'userId'>, Partial<Pick<IContentThread, 'title' | 'communityId' | 'channelId' | 'contentId'>> {}