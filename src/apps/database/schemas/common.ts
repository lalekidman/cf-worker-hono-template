import { text, integer } from 'drizzle-orm/sqlite-core';


export const BaseTableColumns = {
  id: text('id').primaryKey(),
  createdAt: text('created_at').notNull(),
  createdBy: text('created_by'),
  updatedAt: text('updated_at'),
  updatedBy: text('updated_by'),
  _v: integer('version').notNull().default(0),
};