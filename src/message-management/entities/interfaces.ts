import { IEntityBaseProperties, IEntityMethodBaseProperties } from "@/shared/utils/entities";
import { MESSAGE_CONTENT_TYPES } from "@/shared/enums";

export interface IMessage extends IEntityBaseProperties {
  text: string;
  json: any;
  contentType: string;
  edited: boolean;
  parentId: string;
  published: boolean;
  publishedAt: number;
  authorId: string;
  threadId: string;
  deleted: boolean;
  deletedAt: number;
}

export interface IMessageEntityDependencies {
  generateId: () => string;
  sanitizeText: (text: string) => string;
}

export interface IMessageEntity extends IEntityMethodBaseProperties<IMessage> {
  text: string;
  json: any;
  contentType: string;
  edited: boolean;
  parentId: string;
  published: boolean;
  publishedAt: number;
  authorId: string;
  threadId: string;
  deleted: boolean;
  deletedAt: number;
  
  markAsEdited(): void;
  publish(): void;
  unpublish(): void;
  delete(): void;
  restore(): void;
}