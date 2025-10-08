import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { BaseTableColumns } from './common';

export const messageTable = sqliteTable(
  'messages',
  {
    ...BaseTableColumns,
    // Base entity properties (required)
    
    // Message-specific columns
    content: text('content').notNull().default(''), // Unified content field
    contentType: text('content_type').notNull().default('regular'),
    edited: integer('edited', { mode: 'boolean' }).notNull().default(false),
    parentId: text('parent_id'), // Nullable for top-level messages
    authorId: text('author_id').notNull(),

    // Message location - where the message belongs
    location: text('location').notNull(), // 'organization-channel', 'chat-room', 'direct-message'

    // Location-specific fields
    organizationId: text('organization_id'), // For organization-level messages
    channelId: text('channel_id'), // For organization-channel: primary identifier
    chatRoomId: text('chat_room_id'), // For chat-room: primary identifier
    threadId: text('thread_id'), // For direct-message: primary identifier

    // Optional metadata for streaming, AI models, etc.
    metadata: text('metadata', { mode: 'json' }), // JSON metadata

    // Attachments (file URLs, image URLs, etc.)
    attachments: text('attachments', { mode: 'json' }).$type<string[]>().notNull().$default(() => [] as any),

    published: integer('published', { mode: 'boolean' }).notNull().default(false),
    publishedAt: text('published_at'), // ISO Date format, nullable
    deleted: integer('deleted', { mode: 'boolean' }).notNull().default(false),
    deletedAt: text('deleted_at'), // ISO Date format, nullable
  },
  (table) => ({
    // Location indexes
    locationIdx: index('message_location_idx').on(table.location),

    // Location-specific indexes
    chatRoomIdIdx: index('message_chat_room_id_idx').on(table.chatRoomId),
    organizationIdIdx: index('message_organization_id_idx').on(table.organizationId),
    channelIdIdx: index('message_channel_id_idx').on(table.channelId),
    organizationChannelIdx: index('message_organization_channel_idx').on(
      table.organizationId,
      table.channelId,
      table.createdAt
    ),
    chatRoomCompoundIdx: index('message_chat_room_compound_idx').on(
      table.chatRoomId,
      table.published,
      table.deleted,
      table.createdAt
    ),

    // Legacy indexes (keep for backward compatibility)
    authorIdIdx: index('message_author_id_idx').on(table.authorId),
    threadIdIdx: index('message_thread_id_idx').on(table.threadId),
    parentIdIdx: index('message_parent_id_idx').on(table.parentId),
    createdAtIdx: index('message_created_at_idx').on(table.createdAt),
    publishedIdx: index('message_published_idx').on(table.published),
    deletedIdx: index('message_deleted_idx').on(table.deleted),
    contentTypeIdx: index('message_content_type_idx').on(table.contentType),
    threadCompoundIdx: index('message_thread_compound_idx').on(
      table.threadId,
      table.published,
      table.deleted,
      table.createdAt
    ),
    authorCompoundIdx: index('message_author_compound_idx').on(
      table.authorId,
      table.published,
      table.deleted,
      table.createdAt
    ),
    parentCompoundIdx: index('message_parent_compound_idx').on(
      table.parentId,
      table.published,
      table.deleted,
      table.createdAt
    ),
  })
);

export type Message = typeof messageTable.$inferSelect;
export type InsertMessage = typeof messageTable.$inferInsert;