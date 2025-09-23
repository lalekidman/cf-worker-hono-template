import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

export const contentThreadTable = sqliteTable(
  'content_threads',
  {
    // Base entity properties (required)
    id: text('id').primaryKey(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
    _v: integer('version').notNull().default(0),
    
    // Content thread-specific columns
    title: text('title').notNull(),
    channelId: text('channel_id').notNull(),
    communityId: text('community_id').notNull(),
    userId: text('user_id').notNull(),
    contentId: text('content_id'),
  },
  (table) => ({
    channelIdIdx: index('content_thread_channel_id_idx').on(table.channelId),
    communityIdIdx: index('content_thread_community_id_idx').on(table.communityId),
    userIdIdx: index('content_thread_user_id_idx').on(table.userId),
    createdAtIdx: index('content_thread_created_at_idx').on(table.createdAt),
    compoundIdx: index('content_thread_compound_idx').on(
      table.communityId,
      table.channelId,
      table.createdAt
    ),
  })
);

export type ContentThread = typeof contentThreadTable.$inferSelect;
export type InsertContentThread = typeof contentThreadTable.$inferInsert;