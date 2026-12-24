import {sqliteTable, integer, text, index} from 'drizzle-orm/sqlite-core';
export const presence = sqliteTable('presence', {
  id: text('id').primaryKey(),
  last: integer('last').notNull(),
  pose: text('pose').notNull()
}, table=>[index('presence_last').on(table.last)]);
