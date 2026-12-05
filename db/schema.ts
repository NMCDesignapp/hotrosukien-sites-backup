import { sqliteTable, text, integer, real, primaryKey, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
export const EventInfo = sqliteTable('EventInfo', {
  id: text('id').primaryKey().notNull().default("default"),
  name: text('name').notNull().default("SỰ KIỆN ĐẦU TƯ 2025"),
  date: text('date').notNull().default("20/03/2025"),
  location: text('location').notNull().default("TP. Hồ Chí Minh"),
  bannerImage: text('bannerImage'),
  bannerImage2: text('bannerImage2')
});
export const Customer = sqliteTable('Customer', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  advisor: text('advisor').notNull().default(""),
  investmentFee: real('investmentFee').notNull().default(0),
  gift: text('gift').notNull().default(""),
  giftValue: real('giftValue').notNull().default(0),
  status: text('status').notNull().default("Chưa nhận quà"),
  note: text('note').notNull().default(""),
  mcRead: integer('mcRead').notNull().default(0),
  gift2: text('gift2').notNull().default(""),
  createdAt: text('createdAt').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  updatedAt: text('updatedAt').notNull()
}, t => [index('customer_createdAt_idx').on(t.createdAt)]);
export const GiftTier = sqliteTable('GiftTier', {
  id: text('id').primaryKey().notNull(),
  minFee: real('minFee').notNull().default(0),
  maxFee: real('maxFee').notNull().default(10),
  giftName: text('giftName').notNull().default("Quà mới"),
  giftName2: text('giftName2').notNull().default(""),
  giftValue: real('giftValue').notNull().default(500000),
  order: integer('order').notNull().default(0)
});
export const DrawPrize = sqliteTable('DrawPrize', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull().default("Giải nhất"),
  quantity: integer('quantity').notNull().default(1),
  gift: text('gift').notNull().default(""),
  order: integer('order').notNull().default(0)
});
export const LuckyDrawEvent = sqliteTable('LuckyDrawEvent', {
  id: text('id').primaryKey().notNull().default("default"),
  name: text('name').notNull().default("QUAY SỐ MAY MẮN"),
  date: text('date').notNull().default(""),
  location: text('location').notNull().default("")
});
export const RemoteCommand = sqliteTable('RemoteCommand', {
  id: text('id').primaryKey().notNull(),
  command: text('command').notNull(),
  payload: text('payload').notNull().default("{}"),
  createdAt: text('createdAt').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
}, t => [index('remotecommand_createdAt_idx').on(t.createdAt)]);
export const AppConfig = sqliteTable('AppConfig', {
  id: text('id').primaryKey().notNull().default("default"),
  passwordHash: text('passwordHash'),
  failedLoginAttempts: integer('failedLoginAttempts').notNull().default(0),
  lockedUntil: text('lockedUntil')
});
export const EventSnapshot = sqliteTable('EventSnapshot', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  date: text('date').notNull().default(""),
  location: text('location').notNull().default(""),
  savedAt: text('savedAt').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  totalCustomers: integer('totalCustomers').notNull().default(0),
  totalFee: real('totalFee').notNull().default(0),
  totalGiftValue: real('totalGiftValue').notNull().default(0)
}, t => [index('eventsnapshot_savedAt_idx').on(t.savedAt)]);
export const EventSnapshotCustomer = sqliteTable('EventSnapshotCustomer', {
  id: text('id').primaryKey().notNull(),
  snapshotId: text('snapshotId').notNull().references(() => EventSnapshot.id, {onDelete:'cascade'}),
  name: text('name').notNull(),
  advisor: text('advisor').notNull().default(""),
  investmentFee: real('investmentFee').notNull().default(0),
  gift: text('gift').notNull().default(""),
  giftValue: real('giftValue').notNull().default(0),
  gift2: text('gift2').notNull().default(""),
  status: text('status').notNull().default("Chưa nhận quà"),
  note: text('note').notNull().default(""),
  createdAt: text('createdAt').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
}, t => [index('eventsnapshotcustomer_snapshotId_idx').on(t.snapshotId)]);
export const customer_highlight_state = sqliteTable('customer_highlight_state', {
  customer_id: text('customer_id').primaryKey(),
  color: text('color').notNull().default(''),
  updated_at: text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
});
export const event_mode_config = sqliteTable('event_mode_config', {
  id: text('id').primaryKey(),
  mode: text('mode').notNull().default('CUSTOMER'),
  updated_at: text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
});
export const recruitment_candidate = sqliteTable('recruitment_candidate', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  manager: text('manager').notNull().default(''),
  attending: integer('attending').notNull().default(1),
  note: text('note').notNull().default(''),
  created_at: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  updated_at: text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
}, t => [index('recruitment_candidate_created_at_idx').on(t.created_at)]);
export const recruitment_event_config = sqliteTable('recruitment_event_config', {
  id: text('id').primaryKey(),
  name: text('name').notNull().default('SỰ KIỆN TUYỂN DỤNG'),
  date: text('date').notNull().default(''),
  location: text('location').notNull().default(''),
  attendance_title: text('attendance_title').notNull().default('Tham dự BVLN tháng 8'),
  updated_at: text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
});
export const event_ops_runtime = sqliteTable('event_ops_runtime', {
  id: text('id').primaryKey(),
  lifecycle: text('lifecycle').notNull().default('IDLE'),
  started_at: text('started_at'),
  ended_at: text('ended_at'),
  start_snapshot_json: text('start_snapshot_json').notNull().default('{}'),
  last_summary_json: text('last_summary_json').notNull().default('{}'),
  updated_at: text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  draw_generation: text('draw_generation').notNull().default('legacy')
});
export const event_ops_heartbeat = sqliteTable('event_ops_heartbeat', {
  id: text('id').primaryKey(),
  surface: text('surface').notNull().default('main'),
  last_seen: text('last_seen').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  updated_at: text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
});
export const event_ops_undo = sqliteTable('event_ops_undo', {
  id: text('id').primaryKey(),
  action_type: text('action_type').notNull(),
  description: text('description').notNull(),
  payload_json: text('payload_json').notNull(),
  created_at: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  expires_at: text('expires_at').notNull(),
  undone_at: text('undone_at'),
  undo_token: text('undo_token')
}, t => [index('event_ops_undo_created_at_idx').on(t.created_at)]);
export const lucky_draw_winner = sqliteTable('lucky_draw_winner', {
  id: text('id').primaryKey(),
  customer_name: text('customer_name').notNull(),
  advisor: text('advisor').notNull().default(''),
  prize_name: text('prize_name').notNull(),
  gift: text('gift').notNull().default(''),
  draw_mode: text('draw_mode').notNull().default('customer'),
  created_at: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
}, t => [index('lucky_draw_winner_created_at_idx').on(t.created_at)]);
export const event_snapshot_winner = sqliteTable('event_snapshot_winner', {
  snapshot_id: text('snapshot_id').notNull().references(() => EventSnapshot.id, {onDelete:'cascade'}),
  winner_id: text('winner_id').notNull(),
  customer_name: text('customer_name').notNull(),
  advisor: text('advisor').notNull().default(''),
  prize_name: text('prize_name').notNull(),
  gift: text('gift').notNull().default(''),
  draw_mode: text('draw_mode').notNull().default('customer'),
  created_at: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
}, t => [primaryKey({columns:[t.snapshot_id,t.winner_id]})]);
