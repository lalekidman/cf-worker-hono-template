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
    description: text('description').notNull().default(''),
    organizationId: text('organization_id'), // Required for organization-room, null for direct-message
    channelId: text('channel_id'), // Optional for organization-room, null for direct-message
    ownerId: text('owner_id').notNull(),
    type: text('type').notNull().default('organization-room'), // 'organization-room', 'direct-message'
    status: text('status').notNull().default('active'), // 'active', 'archived', 'suspended'
    visibility: text('visibility').notNull().default('public'), // 'public', 'private'
    settings: text('settings', { mode: 'json' }).notNull(), // JSON settings object
    participantCount: integer('participant_count').notNull().default(0),
    lastActivityAt: text('last_activity_at').notNull(), // ISO Date format
  },
  (table) => ({
    // Primary indexes for common queries
    nameIdx: index('chat_room_name_idx').on(table.name),
    organizationIdIdx: index('chat_room_organization_id_idx').on(table.organizationId),
    channelIdIdx: index('chat_room_channel_id_idx').on(table.channelId),
    ownerIdIdx: index('chat_room_owner_id_idx').on(table.ownerId),
    typeIdx: index('chat_room_type_idx').on(table.type),
    statusIdx: index('chat_room_status_idx').on(table.status),
    visibilityIdx: index('chat_room_visibility_idx').on(table.visibility),
    participantCountIdx: index('chat_room_participant_count_idx').on(table.participantCount),
    lastActivityAtIdx: index('chat_room_last_activity_at_idx').on(table.lastActivityAt),

    // Compound indexes for efficient filtering
    organizationStatusIdx: index('chat_room_organization_status_idx').on(
      table.organizationId,
      table.status,
      table.visibility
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
      table.visibility,
      table.lastActivityAt,
      table.participantCount
    ),
  })
);

export type ChatRoom = typeof chatRoomTable.$inferSelect;
export type InsertChatRoom = typeof chatRoomTable.$inferInsert;