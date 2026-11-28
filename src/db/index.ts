import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from './schema.ts';

const dataDir = path.resolve(process.cwd(), 'data');
export const uploadsDir = path.resolve(dataDir, 'uploads');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dbPath = path.resolve(dataDir, 'getregister.db');

declare global {
  var _sqliteClient: Database.Database | undefined;
}

function getSqliteClient(): Database.Database {
  if (!global._sqliteClient) {
    const client = new Database(dbPath);
    client.pragma('journal_mode = WAL');
    client.pragma('foreign_keys = ON');
    client.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'engineer',
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS datasheets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        file_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        storage_path TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS parsing_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        datasheet_id INTEGER REFERENCES datasheets(id) ON DELETE SET NULL,
        file_name TEXT NOT NULL,
        mcu_family TEXT NOT NULL,
        target_language TEXT NOT NULL,
        register_name TEXT NOT NULL DEFAULT 'PERIPH_REG',
        base_address TEXT NOT NULL DEFAULT '0x40000000',
        bitfield_count INTEGER NOT NULL DEFAULT 0,
        parsing_logs_json TEXT NOT NULL,
        generated_code TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_datasheets_user_id ON datasheets(user_id);
      CREATE INDEX IF NOT EXISTS idx_parsing_history_user_id ON parsing_history(user_id);
    `);
    global._sqliteClient = client;
  }
  return global._sqliteClient;
}

export const sqlite = getSqliteClient();
export const db = drizzle(sqlite, { schema });
