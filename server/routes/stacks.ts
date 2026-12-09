import { Hono } from "hono"
import type { Database } from "better-sqlite3"
import type { Stack } from "../../shared/wire.ts"
import { err } from "../app.ts"
import { nextColor } from "../db.ts"

export function stacksRoutes(db: Database): Hono {
  const app = new Hono()

  /** Body: { name } — color assigned round-robin from the palette. */
  app.post("/", async (c) => {
    let payload: { name?: unknown }
    try {
      payload = await c.req.json<{ name?: unknown }>()
    } catch {
      return err(c, 400, "bad_json")
    }
    const name = typeof payload?.name === "string" ? payload.name.trim() : ""
    if (name.length === 0) {return err(c, 400, "bad_stack_name")}
    const clash = db.prepare(`SELECT 1 FROM stacks WHERE name = ?`).get(name)
    if (clash) {return err(c, 409, "stack_exists")}
    const info = db.prepare(`INSERT INTO stacks (name, color) VALUES (?, ?)`).run(name, nextColor(db))
    const stack = db
      .prepare<[number], Stack>(`SELECT id, name, color FROM stacks WHERE id = ?`)
      .get(Number(info.lastInsertRowid))
    return c.json(stack, 201)
  })

  /** Body: { name } — rename; uniqueness is NOCASE. */
  app.put("/:id", async (c) => {
    const stackId = Number(c.req.param("id"))
    if (!Number.isInteger(stackId)) {return err(c, 404, "stack_not_found")}
    let payload: { name?: unknown }
    try {
      payload = await c.req.json<{ name?: unknown }>()
    } catch {
      return err(c, 400, "bad_json")
    }
    const name = typeof payload?.name === "string" ? payload.name.trim() : ""
    if (name.length === 0) {return err(c, 400, "bad_stack_name")}
    const clash = db.prepare(`SELECT 1 FROM stacks WHERE name = ? AND id != ?`).get(name, stackId)
    if (clash) {return err(c, 409, "stack_exists")}
    const info = db.prepare(`UPDATE stacks SET name = ? WHERE id = ?`).run(name, stackId)
    if (info.changes === 0 && !db.prepare(`SELECT 1 FROM stacks WHERE id = ?`).get(stackId)) {
      return err(c, 404, "stack_not_found")
    }
    const stack = db.prepare<[number], Stack>(`SELECT id, name, color FROM stacks WHERE id = ?`).get(stackId)
    return c.json(stack)
  })

  /** Dissolve: unlink from notes; notes themselves are untouched. */
  app.delete("/:id", (c) => {
    const stackId = Number(c.req.param("id"))
    if (!Number.isInteger(stackId)) {return err(c, 404, "stack_not_found")}
    db.transaction(() => {
      db.prepare(`DELETE FROM note_stacks WHERE stack_id = ?`).run(stackId)
      db.prepare(`DELETE FROM stacks WHERE id = ?`).run(stackId)
    })()
    return c.json({ ok: true })
  })

  return app
}
