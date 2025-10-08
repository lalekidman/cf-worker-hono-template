import { IEntityBaseDependencies, IEntityBaseProperties, IEntityMethodBaseProperties } from "@/shared/utils/entities";
import { MESSAGE_CONTENT_TYPES } from "@/shared/enums";
export type MessageLocation = 'organization-channel' | 'chat-room' | 'direct-message';
export interface IMessage extends IEntityBaseProperties {
  content: string; // Unified content field (plain text or JSON string)
  contentType: string; // Message content type
  edited: boolean;
  parentId: string | null; // Nullable for top-level messages

  authorId: string;

  // Message location - defines where the message belongs
  location: string; // 'organization-channel' | 'chat-room' | 'direct-message'

  // Location-specific fields
  organizationId: string | null; // For organization-level messages
  channelId: string | null; // For organization-channel: primary identifier
  chatRoomId: string | null; // For chat-room: primary identifier
  threadId: string | null; // For direct-message: primary identifier

  // Optional metadata for streaming, AI models, etc.
  metadata: Record<string, any> | null;

  // Attachments (file URLs, image URLs, etc.)
  attachments: string[];

  published: boolean;
  publishedAt: string | null; // ISO Date format
  deleted: boolean;
  deletedAt: string | null; // ISO Date format
}

export interface IMessageEntityDependencies extends IEntityBaseDependencies {
  sanitizeText: (text: string) => string;
}

export interface IMessageEntity extends IEntityMethodBaseProperties<IMessage> {
  // Content accessors
  content: string;
  parsedContent: any; // Auto-parses JSON content based on contentType

  // Content manipulation
  setPlainContent(text: string): void;
  setStructuredContent(data: object): void;
  appendContent(chunk: string): void; // For streaming updates

  // Lifecycle methods
  markAsEdited(): void;
  publish(): void;
  unpublish(): void;
  delete(): void;
  restore(): void;
}