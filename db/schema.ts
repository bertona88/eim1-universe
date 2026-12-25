import {sqliteTable, integer, text, index} from 'drizzle-orm/sqlite-core';
export const presence = sqliteTable('presence', {
  id: text('id').primaryKey(),
  last: integer('last').notNull(),
  pose: text('pose').notNull()
}, table=>[index('presence_last').on(table.last)]);

// A visit is a short lease. Its digest never appears in public poses.
export const travelers = sqliteTable('travelers', {
  id: text('id').primaryKey(),
  lease: text('lease').notNull().unique(),
  expires: integer('expires').notNull(),
  keep: integer('keep').notNull(),
  turn: integer('turn').notNull(),
  state: text('state').notNull()
}, table=>[index('traveler_expiry').on(table.expires), index('guest_cleanup').on(table.keep,table.expires)]);
export const verses = sqliteTable('verses', {
  owner: text('owner').primaryKey(),
  invite: text('invite').notNull().unique(),
  first: integer('first').notNull(),
  second: integer('second').notNull(),
  updated: integer('updated').notNull(),
  companion: text('companion'),
  gift: text('gift')
}, table=>[index('verse_age').on(table.updated),index('verse_companion').on(table.companion)]);
export const windows = sqliteTable('arrival_windows', {
  bucket: text('bucket').primaryKey(),
  until: integer('until').notNull(),
  hits: integer('hits').notNull()
}, t=>[index('window_age').on(t.until)]);
