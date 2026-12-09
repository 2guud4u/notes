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
      updated_at TEXT    NOT NULL,
      -- Idea-ness (ADR-0003): NULL = plain Note; 'idea' = Idea with a pipeline status.
      kind       TEXT    CHECK (kind IN ('idea')),
      status     TEXT    CHECK (status IN ('captured', 'researching', 'validated', 'killed', 'graduated')),
      problem    TEXT    NOT NULL DEFAULT '',
      audience   TEXT    NOT NULL DEFAULT '',
      solution   TEXT    NOT NULL DEFAULT '',
      kill_reason TEXT   NOT NULL DEFAULT ''
    );

    -- Bookkeeping for idempotent ALTER TABLE ADD COLUMN (SQLite lacks IF NOT EXISTS there).
    CREATE TABLE IF NOT EXISTS _schema_migrations (name TEXT PRIMARY KEY);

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

    -- Append-only research/evidence artifacts on an Idea (ADR-0003): text or binary file, ≤10 MB.
    CREATE TABLE IF NOT EXISTS artifacts (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      note_id    INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
      kind       TEXT    NOT NULL CHECK (kind IN ('text', 'file')),
      title      TEXT    NOT NULL DEFAULT '',
      source     TEXT    NOT NULL DEFAULT '',
      mime       TEXT    NOT NULL DEFAULT '',
      filename   TEXT    NOT NULL DEFAULT '',
      size       INTEGER NOT NULL DEFAULT 0,
      body       TEXT,
      data       BLOB,
      created_at TEXT    NOT NULL
    );

    -- Ideas-only tags (Stacks stay a Board concept).
    CREATE TABLE IF NOT EXISTS idea_tags (
      note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
      tag     TEXT    NOT NULL COLLATE NOCASE,
      PRIMARY KEY (note_id, tag)
    );
  `)
  // DBs created before the Ideas feature: add the idea columns in place.
  addColumnIfMissing(db, "notes", "kind", "TEXT CHECK (kind IN ('idea'))")
  addColumnIfMissing(db, "notes", "status", "TEXT CHECK (status IN ('captured', 'researching', 'validated', 'killed', 'graduated'))")
  addColumnIfMissing(db, "notes", "problem", "TEXT NOT NULL DEFAULT ''")
  addColumnIfMissing(db, "notes", "audience", "TEXT NOT NULL DEFAULT ''")
  addColumnIfMissing(db, "notes", "solution", "TEXT NOT NULL DEFAULT ''")
  addColumnIfMissing(db, "notes", "kill_reason", "TEXT NOT NULL DEFAULT ''")
}

/** Idempotent ADD COLUMN: fresh DBs get the columns in CREATE TABLE, so check real presence, not just the log. */
function addColumnIfMissing(db: Database.Database, table: string, column: string, ddl: string): void {
  const cols = db.prepare<[], { name: string }>(`PRAGMA table_info(${table})`).all()
  if (cols.some((c) => c.name === column)) {return}
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`)
  db.prepare(`INSERT OR IGNORE INTO _schema_migrations (name) VALUES (?)`).run(`${table}.${column}`)
}

/** Next sticky color, round-robin over the palette by stack count. */
export function nextColor(db: Database.Database): string {
  const { n } = db.prepare<[], { n: number }>(`SELECT COUNT(*) AS n FROM stacks`).get() ?? { n: 0 }
  return hexAt(n)
}
