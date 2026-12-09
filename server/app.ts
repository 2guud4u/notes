import fs from "node:fs"
import path from "node:path"
import type { Context } from "hono"
import { Hono } from "hono"
import type { Database } from "better-sqlite3"
import type { ContentfulStatusCode } from "hono/utils/http-status"
import type { BoardState, Note, Stack } from "../shared/wire.ts"
import { notesRoutes } from "./routes/notes.ts"
import { stacksRoutes } from "./routes/stacks.ts"
import { ideasRoutes } from "./routes/ideas.ts"

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
} as const

function isMimeKey(ext: string): ext is keyof typeof MIME {
  return Object.hasOwn(MIME, ext)
}

function contentType(file: string): string {
  const ext = path.extname(file)
  return isMimeKey(ext) ? MIME[ext] : "application/octet-stream"
}

/** Single error source: { error: snake_case_code } on the wire, like wts. */
export function err(c: Context, status: ContentfulStatusCode, code: string): Response {
  return c.json({ error: code }, status)
}

/** SQLite row for one note: archived is 0/1 until mapped onto the wire Note. */
type NoteRow = Omit<Note, "stack_ids" | "archived"> & { archived: number }
type IdRow = { id: number }
type StackIdRow = { stack_id: number }

/** Wire shape for one note: row + stack_ids in join order. */
export function noteWithStacks(db: Database, id: number): Note | undefined {
  const getNote = db.prepare<[number], NoteRow>(
    `SELECT id, title, body, archived, "order", created_at, updated_at
     FROM notes WHERE id = ?`,
  )
  const row = getNote.get(id)
  if (!row) {return undefined}
  const getStacks = db.prepare<[number], StackIdRow>(
    `SELECT stack_id FROM note_stacks WHERE note_id = ? ORDER BY position`,
  )
  const rows = getStacks.all(id)
  const stack_ids = rows.map((r) => r.stack_id)
  return { ...row, archived: row.archived === 1, stack_ids }
}

export function createApp(db: Database): Hono {
  const app = new Hono()

  app.get("/api/board", (c) => {
    // One global manual order; archived notes come back too, client splits the tabs.
    // Ideas (kind='idea') live in their own tab and never appear on the Board (ADR-0003).
    const rows = db
      .prepare<[], IdRow>(
        `SELECT id FROM notes WHERE kind IS NULL ORDER BY "order" ASC, id ASC`,
      )
      .all()
    const notes = rows.map((r) => noteWithStacks(db, r.id)).filter((n): n is Note => !!n)
    const stacks = db
      .prepare<[], Stack>(`SELECT id, name, color FROM stacks ORDER BY name COLLATE NOCASE`)
      .all()
    const body: BoardState = { notes, stacks }
    return c.json(body)
  })

  app.route("/api/notes", notesRoutes(db))
  app.route("/api/stacks", stacksRoutes(db))
  app.route("/api/ideas", ideasRoutes(db))

  // SPA: serve built files from dist/client; anything unknown (non-API) gets index.html.
  const clientRoot = path.resolve("dist/client")
  app.get("*", (c) => {
    let p: string
    try {
      p = decodeURIComponent(c.req.path)
    } catch {
      return err(c, 400, "bad_path")
    }
    if (p.startsWith("/api/")) {return err(c, 404, "not_found")}
    // Containment check via path.relative — prefix string compares are unsafe.
    const requested = path.resolve(clientRoot, "." + (p === "/" ? "/index.html" : p))
    const rel = path.relative(clientRoot, requested)
    const isFile =
      rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel) &&
      fs.existsSync(requested) && fs.statSync(requested).isFile()
    const file = isFile ? requested : path.join(clientRoot, "index.html")
    if (!fs.existsSync(file)) {return c.text("client not built — run npm run build", 503)}
    return c.body(fs.readFileSync(file), 200, { "Content-Type": contentType(file) })
  })

  return app
}
