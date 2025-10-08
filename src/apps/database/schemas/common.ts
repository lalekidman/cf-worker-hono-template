import { text, integer } from 'drizzle-orm/sqlite-core';


export const BaseTableColumns = {
  id: text('id').primaryKey(),
  createdAt: text().notNull(),
  createdBy: text(),
  updatedAt: text(),
  updatedBy: text(),
  _v: integer('version').notNull().default(0),
};