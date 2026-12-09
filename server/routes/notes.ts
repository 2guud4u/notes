import { Hono } from "hono"
import type { Context } from "hono"
import type { Database } from "better-sqlite3"
import { err, noteWithStacks } from "../app.ts"

type Body = { title?: unknown; body?: unknown; stack_ids?: unknown; ordered_ids?: unknown }

/** Parse the JSON body or return undefined on malformed input. */
async function jsonBody(c: Context): Promise<Body | undefined> {
  try {
    const payload = await c.req.json<Body>()
    return payload && typeof payload === "object" ? payload : undefined
  } catch {
    return undefined
  }
}

/** Validate + normalize stack_ids; dedup, keep caller order (position 0 = Primary Stack). */
function parseStackIds(db: Database, raw: unknown): Array<number> | undefined {
  if (!Array.isArray(raw)) {return undefined}
  const exists = db.prepare(`SELECT 1 FROM stacks WHERE id = ?`)
  const ids: Array<number> = []
  for (const v of raw) {
    if (typeof v !== "number" || !Number.isInteger(v) || ids.includes(v)) {return undefined}
    if (!exists.get(v)) {return undefined}
    ids.push(v)
  }
  return ids
}

function parseText(raw: unknown): string | undefined {
  return typeof raw === "string" ? raw : undefined
}

export function notesRoutes(db: Database): Hono {
  const app = new Hono()

  app.post("/", async (c) => {
    const payload = await jsonBody(c)
    if (!payload) {return err(c, 400, "bad_json")}
    const title = parseText(payload.title) ?? ""
    const body = parseText(payload.body) ?? ""
    const stackIds = payload.stack_ids === undefined ? [] : parseStackIds(db, payload.stack_ids)
    if (!stackIds) {return err(c, 400, "bad_stack_ids")}

    const now = new Date().toISOString()
    // New notes join the bottom of the global order.
    const { m } = db
      .prepare<[], { m: number }>(`SELECT COALESCE(MAX("order"), -1) AS m FROM notes`)
      .get() ?? { m: -1 }
    const create = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO notes (title, body, archived, "order", created_at, updated_at)
           VALUES (?, ?, 0, ?, ?, ?)`,
        )
        .run(title, body, m + 1, now, now)
      const noteId = Number(info.lastInsertRowid)
      const link = db.prepare(`INSERT INTO note_stacks (note_id, stack_id, position) VALUES (?, ?, ?)`)
      stackIds.forEach((sid, pos) => link.run(noteId, sid, pos))
      return noteId
    })
    const note = noteWithStacks(db, create())
    return c.json(note, 201)
  })

  app.get("/:id", (c) => {
    const noteId = Number(c.req.param("id"))
    const note = Number.isInteger(noteId) ? noteWithStacks(db, noteId) : undefined
    return note ? c.json(note) : err(c, 404, "note_not_found")
  })

  app.put("/:id", async (c) => {
    const noteId = Number(c.req.param("id"))
    if (!Number.isInteger(noteId) || !noteWithStacks(db, noteId)) {return err(c, 404, "note_not_found")}
    const payload = await jsonBody(c)
    if (!payload) {return err(c, 400, "bad_json")}
    const title = parseText(payload.title)
    const body = parseText(payload.body)
    const stackIds = payload.stack_ids === undefined ? undefined : parseStackIds(db, payload.stack_ids)
    if (payload.stack_ids !== undefined && !stackIds) {return err(c, 400, "bad_stack_ids")}

    const now = new Date().toISOString()
    db.transaction(() => {
      if (title !== undefined || body !== undefined) {
        db.prepare(
          `UPDATE notes SET
             title = COALESCE(?, title),
             body = COALESCE(?, body),
             updated_at = ?
           WHERE id = ?`,
        ).run(title ?? null, body ?? null, now, noteId)
      }
      if (stackIds) {
        db.prepare(`DELETE FROM note_stacks WHERE note_id = ?`).run(noteId)
        const link = db.prepare(`INSERT INTO note_stacks (note_id, stack_id, position) VALUES (?, ?, ?)`)
        stackIds.forEach((sid, pos) => link.run(noteId, sid, pos))
      }
    })()
    return c.json(noteWithStacks(db, noteId))
  })

  /** Archive is the only removal — no hard delete endpoint exists by design. */
  app.post("/:id/archive", (c) => setArchived(c, db, Number(c.req.param("id")), 1))
  app.post("/:id/unarchive", (c) => setArchived(c, db, Number(c.req.param("id")), 0))

  /** Body: { ordered_ids: number[] } — the full global order. */
  app.post("/order", async (c) => {
    const payload = await jsonBody(c)
    const list = payload?.ordered_ids
    if (!Array.isArray(list) || !list.every((v) => Number.isInteger(v))) {
      return err(c, 400, "bad_order")
    }
    const ids = list.filter((v): v is number => Number.isInteger(v))
    if (new Set(ids).size !== ids.length) {return err(c, 400, "bad_order")}
    // Contract: the full global order (every note exactly once) — the client sends board-wide ids.
    const { n } = db.prepare<[], { n: number }>(`SELECT COUNT(*) AS n FROM notes`).get() ?? { n: 0 }
    if (ids.length !== n) {return err(c, 400, "bad_order")}
    const placeholders = ids.map(() => "?").join(",")
    const rows = db
      .prepare<Array<unknown>, { id: number }>(`SELECT id FROM notes WHERE id IN (${placeholders})`)
      .all(...ids)
    if (rows.length !== ids.length) {return err(c, 400, "bad_order")}
    const upd = db.prepare(`UPDATE notes SET "order" = ? WHERE id = ?`)
    db.transaction(() => ids.forEach((nid, i) => upd.run(i, nid)))()
    return c.json({ ok: true })
  })

  return app
}

function setArchived(c: Context, db: Database, noteId: number, flag: 0 | 1) {
  if (!Number.isInteger(noteId)) {return err(c, 404, "note_not_found")}
  const now = new Date().toISOString()
  const info = db
    .prepare(`UPDATE notes SET archived = ?, updated_at = ? WHERE id = ?`)
    .run(flag, now, noteId)
  if (info.changes === 0) {return err(c, 404, "note_not_found")}
  return c.json(noteWithStacks(db, noteId))
}
