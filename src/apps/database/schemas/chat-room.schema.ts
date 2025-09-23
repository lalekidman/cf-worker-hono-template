import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

export const chatRoomTable = sqliteTable(
  'chat_rooms',
  {
    // Base entity properties (required)
    id: text('id').primaryKey(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
    _v: integer('version').notNull().default(0),
    
    // Chat room-specific columns
    name: text('name').notNull(),
    description: text('description'),
    contentThreadId: text('content_thread_id').notNull().unique(), // Links to content thread
    communityId: text('community_id').notNull(),
    channelId: text('channel_id'),
    ownerId: text('owner_id').notNull(),
    type: text('type').notNull().default('public'), // 'public', 'private', 'direct_message', 'group'
    status: text('status').notNull().default('active'), // 'active', 'archived', 'suspended'
    isPrivate: integer('is_private', { mode: 'boolean' }).notNull().default(false),
    settings: text('settings', { mode: 'json' }).notNull(), // JSON settings object
    participantCount: integer('participant_count').notNull().default(0),
    lastActivityAt: integer('last_activity_at', { mode: 'timestamp' }),
  },
  (table) => ({
    // Primary indexes for common queries
    nameIdx: index('chat_room_name_idx').on(table.name),
    contentThreadIdIdx: index('chat_room_content_thread_id_idx').on(table.contentThreadId),
    communityIdIdx: index('chat_room_community_id_idx').on(table.communityId),
    channelIdIdx: index('chat_room_channel_id_idx').on(table.channelId),
    ownerIdIdx: index('chat_room_owner_id_idx').on(table.ownerId),
    typeIdx: index('chat_room_type_idx').on(table.type),
    statusIdx: index('chat_room_status_idx').on(table.status),
    isPrivateIdx: index('chat_room_is_private_idx').on(table.isPrivate),
    participantCountIdx: index('chat_room_participant_count_idx').on(table.participantCount),
    lastActivityAtIdx: index('chat_room_last_activity_at_idx').on(table.lastActivityAt),
    
    // Compound indexes for efficient filtering
    communityStatusIdx: index('chat_room_community_status_idx').on(
      table.communityId,
      table.status,
      table.isPrivate
    ),
    channelActiveIdx: index('chat_room_channel_active_idx').on(
      table.channelId,
      table.status,
      table.lastActivityAt
    ),
    ownerActiveIdx: index('chat_room_owner_active_idx').on(
      table.ownerId,
      table.status,
      table.createdAt
    ),
    typeStatusIdx: index('chat_room_type_status_idx').on(
      table.type,
      table.status,
      table.lastActivityAt
    ),
    activityRankingIdx: index('chat_room_activity_ranking_idx').on(
      table.status,
      table.isPrivate,
      table.lastActivityAt,
      table.participantCount
    ),
  })
);

export type ChatRoom = typeof chatRoomTable.$inferSelect;
export type InsertChatRoom = typeof chatRoomTable.$inferInsert;