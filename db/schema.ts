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

// One shared row per invitation. Both sides see the same decision.
// Participant IDs are internal traveler digests and never cross the wire.
export const vows = sqliteTable('vows', {
  id: text('id').primaryKey(),
  sender: text('sender').notNull(),
  recipient: text('recipient').notNull(),
  status: text('status').notNull(),
  place: text('place').notNull(),
  bridge: integer('bridge').notNull(),
  lasting: integer('lasting').notNull(),
  expires: integer('expires').notNull(),
  wed: integer('wed'),
  receipt: text('receipt').notNull()
}, table=>[
  index('vow_sender').on(table.sender,table.status,table.expires),
  index('vow_recipient').on(table.recipient,table.status,table.expires),
  index('vow_expiry').on(table.expires)
])

// A raft conversation lasts 15 minutes. Its paired verses can cross visits.
export const lanterns = sqliteTable('lanterns', {
  id:text('id').primaryKey(), owner:text('owner').notNull(), author:text('author').notNull(),
  line:text('line').notNull(), hue:text('hue').notNull(), at:integer('at').notNull(),
  replyBy:text('reply_by'), partner:text('partner'), answer:text('answer'), lit:integer('lit'),
  receipt:text('receipt').notNull()
},t=>[index('lantern_time').on(t.at),index('lantern_owner').on(t.owner,t.at),index('lantern_partner').on(t.replyBy,t.at)])
export const moments = sqliteTable('moments',{
  id:text('id').primaryKey(), actor:text('actor').notNull(), marker:text('marker'),
  name:text('name').notNull(), kind:text('kind').notNull(), text:text('text').notNull(),
  at:integer('at').notNull()
},t=>[index('moment_time').on(t.at),index('moment_actor').on(t.actor,t.at),index('moment_kind').on(t.kind,t.at)])

// A numbered mooring is stable even if the builder changes its name.
export const islets=sqliteTable('islets',{
  slot:integer('slot').primaryKey(), owner:text('owner').notNull(), design:text('design').notNull(),
  rev:integer('rev').notNull(), updated:integer('updated').notNull(), receipt:text('receipt').notNull()
},t=>[index('islet_owner').on(t.owner)])
export const memories=sqliteTable('memories',{
  id:integer('id').primaryKey({autoIncrement:true}), first:text('first').notNull(), second:text('second').notNull(),
  at:integer('at').notNull(), kind:text('kind').notNull(), detail:text('detail').notNull(),
  author:text('author').notNull(), peer:text('peer').notNull(), place:text('place').notNull()
},t=>[index('memory_first').on(t.first,t.at),index('memory_second').on(t.second,t.at)])
export const rites=sqliteTable('rites',{
  id:text('id').primaryKey(), party:text('party').notNull(), place:text('place').notNull(),
  expires:integer('expires').notNull(), receipt:text('receipt').notNull(), status:text('status').notNull()
},t=>[index('rite_expiry').on(t.expires)])
export const pulse=sqliteTable('pulse',{
  id:integer('id').primaryKey(),seq:integer('seq').notNull(), at:integer('at').notNull()
})
