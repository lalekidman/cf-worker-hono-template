import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

export const messageTable = sqliteTable(
  'messages',
  {
    // Base entity properties (required)
    id: text('id').primaryKey(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
    _v: integer('version').notNull().default(0),
    
    // Message-specific columns
    text: text('text').notNull().default(''),
    json: text('json', { mode: 'json' }),
    contentType: text('content_type').notNull().default('regular'),
    edited: integer('edited', { mode: 'boolean' }).notNull().default(false),
    parentId: text('parent_id').notNull().default(''),
    published: integer('published', { mode: 'boolean' }).notNull().default(false),
    publishedAt: integer('published_at', { mode: 'timestamp_ms' }),
    authorId: text('author_id').notNull(),
    threadId: text('thread_id').notNull().default(''),
    deleted: integer('deleted', { mode: 'boolean' }).notNull().default(false),
    deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
  },
  (table) => ({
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