import { relations } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('engineer'),
  createdAt: integer('created_at').notNull(),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const datasheets = sqliteTable('datasheets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull(),
  storagePath: text('storage_path').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const parsingHistory = sqliteTable('parsing_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  datasheetId: integer('datasheet_id').references(() => datasheets.id, {
    onDelete: 'set null',
  }),
  fileName: text('file_name').notNull(),
  mcuFamily: text('mcu_family').notNull(),
  targetLanguage: text('target_language').notNull(),
  registerName: text('register_name').notNull().default('PERIPH_REG'),
  baseAddress: text('base_address').notNull().default('0x40000000'),
  bitfieldCount: integer('bitfield_count').notNull().default(0),
  parsingLogsJson: text('parsing_logs_json').notNull(),
  generatedCode: text('generated_code').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  datasheets: many(datasheets),
  parsingHistory: many(parsingHistory),
}));

export const datasheetsRelations = relations(datasheets, ({ one, many }) => ({
  user: one(users, {
    fields: [datasheets.userId],
    references: [users.id],
  }),
  histories: many(parsingHistory),
}));

export const parsingHistoryRelations = relations(parsingHistory, ({ one }) => ({
  user: one(users, {
    fields: [parsingHistory.userId],
    references: [users.id],
  }),
  datasheet: one(datasheets, {
    fields: [parsingHistory.datasheetId],
    references: [datasheets.id],
  }),
}));

export type UserRecord = typeof users.$inferSelect;
export type DatasheetRecord = typeof datasheets.$inferSelect;
export type ParsingHistoryRecord = typeof parsingHistory.$inferSelect;
