import fs from "node:fs"
import path from "node:path"
import Database from "better-sqlite3"
import { hexAt } from "../shared/wire.ts"

/** SQLite lives at DB_PATH (compose mounts /data); WAL keeps the future LLM's sqlite3 readers non-blocking. */
export function openDb(dbPath: string): Database.Database {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const db = new Database(dbPath)
  db.pragma("journal_mode = WAL")
  db.pragma("foreign_keys = ON")
  migrate(db)
  return db
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      title      TEXT    NOT NULL DEFAULT '',
      body       TEXT    NOT NULL DEFAULT '',
      archived   INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
      "order"    INTEGER NOT NULL,
      created_at TEXT    NOT NULL,
      updated_at TEXT    NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stacks (
      id    INTEGER PRIMARY KEY AUTOINCREMENT,
      name  TEXT NOT NULL UNIQUE COLLATE NOCASE,
      color TEXT NOT NULL
    );

    -- Join order (position) defines the Primary Stack: position 0 decides the sticky color.
    CREATE TABLE IF NOT EXISTS note_stacks (
      note_id  INTEGER NOT NULL REFERENCES notes(id)  ON DELETE CASCADE,
      stack_id INTEGER NOT NULL REFERENCES stacks(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      PRIMARY KEY (note_id, stack_id)
    );
  `)
}

/** Next sticky color, round-robin over the palette by stack count. */
export function nextColor(db: Database.Database): string {
  const { n } = db.prepare(`SELECT COUNT(*) AS n FROM stacks`).get() as { n: number }
  return hexAt(n)
}
