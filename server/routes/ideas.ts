import { Hono } from "hono"
import type { Context } from "hono"
import type { Database } from "better-sqlite3"
import type { Artifact, Idea, IdeaStatus } from "../../shared/wire.ts"
import { IDEA_STATUSES } from "../../shared/wire.ts"
import { err } from "../app.ts"

/** 10 MB cap on artifact files (ADR-0003). */
const MAX_ARTIFACT_BYTES = 10 * 1024 * 1024

type NoteRow = {
  id: number
  title: string
  body: string
  archived: number
  order: number
  created_at: string
  updated_at: string
  kind: string | null
  status: string | null
  problem: string
  audience: string
  solution: string
  kill_reason: string
}

type ArtifactRow = Omit<Artifact, "body"> & { body: string | null }

/** Wire shape for one idea: note row + tags + artifact count. */
export function ideaWithMeta(db: Database, id: number): Idea | undefined {
  const row = db
    .prepare<[number], NoteRow>(
      `SELECT id, title, body, archived, "order", created_at, updated_at,
              kind, status, problem, audience, solution, kill_reason
       FROM notes WHERE id = ?`,
    )
    .get(id)
  if (!row || row.kind !== "idea") {return undefined}
  const tags = db
    .prepare<[number], { tag: string }>(`SELECT tag FROM idea_tags WHERE note_id = ? ORDER BY tag COLLATE NOCASE`)
    .all(id)
    .map((r) => r.tag)
  const { n } = db
    .prepare<[number], { n: number }>(`SELECT COUNT(*) AS n FROM artifacts WHERE note_id = ?`)
    .get(id) ?? { n: 0 }
  return {
    ...row,
    archived: row.archived === 1,
    stack_ids: [],
    kind: "idea",
    status: isIdeaStatus(row.status) ? row.status : "captured",
    problem: row.problem,
    audience: row.audience,
    solution: row.solution,
    kill_reason: row.kill_reason,
    tags,
    artifact_count: n,
  }
}

function isIdea(db: Database, id: number): boolean {
  return !!db.prepare(`SELECT 1 FROM notes WHERE id = ? AND kind = 'idea'`).get(id)
}

function isIdeaStatus(v: unknown): v is IdeaStatus {
  return typeof v === "string" && IDEA_STATUSES.some((s) => s === v)
}

/** Parsed idea request body; every field is validated before use. */
type IdeaPayload = {
  title?: unknown
  body?: unknown
  problem?: unknown
  audience?: unknown
  solution?: unknown
  kill_reason?: unknown
  tags?: unknown
  status?: unknown
}
type ArtifactPayload = { body?: unknown; title?: unknown; source?: unknown; kind?: unknown }

function parseTags(raw: unknown): Array<string> | undefined {
  if (!Array.isArray(raw)) {return undefined}
  const tags: Array<string> = []
  for (const v of raw) {
    if (typeof v !== "string") {return undefined}
    const t = v.trim()
    if (t.length === 0 || t.length > 64 || tags.some((x) => x.toLowerCase() === t.toLowerCase())) {
      return undefined
    }
    tags.push(t)
  }
  return tags
}

export function ideasRoutes(db: Database): Hono {
  const app = new Hono()

  /** All ideas + the tag vocabulary; the client filters by status/tag. Killed ideas included. */
  app.get("/", (c) => {
    const rows = db
      .prepare<[], { id: number }>(`SELECT id FROM notes WHERE kind = 'idea' ORDER BY "order" ASC, id ASC`)
      .all()
    const ideas = rows.map((r) => ideaWithMeta(db, r.id)).filter((i): i is Idea => !!i)
    const tags = db
      .prepare<[], { tag: string }>(`SELECT DISTINCT tag FROM idea_tags ORDER BY tag COLLATE NOCASE`)
      .all()
      .map((r) => r.tag)
    return c.json({ ideas, tags })
  })

  /** Body: { title, body?, problem?, audience?, solution?, tags?, status?, kill_reason? } — new ideas join the bottom. */
  app.post("/", async (c) => {
    let payload: IdeaPayload
    try {
      payload = await c.req.json<IdeaPayload>()
    } catch {
      return err(c, 400, "bad_json")
    }
    const title = typeof payload.title === "string" ? payload.title : ""
    const body = typeof payload.body === "string" ? payload.body : ""
    const problem = typeof payload.problem === "string" ? payload.problem : ""
    const audience = typeof payload.audience === "string" ? payload.audience : ""
    const solution = typeof payload.solution === "string" ? payload.solution : ""
    const killReason = typeof payload.kill_reason === "string" ? payload.kill_reason : ""
    const tags = payload.tags === undefined ? [] : parseTags(payload.tags)
    if (!tags) {return err(c, 400, "bad_tags")}
    const status = payload.status === undefined ? "captured" : payload.status
    if (!isIdeaStatus(status)) {return err(c, 400, "bad_status")}

    const now = new Date().toISOString()
    const { m } = db
      .prepare<[], { m: number }>(`SELECT COALESCE(MAX("order"), -1) AS m FROM notes`)
      .get() ?? { m: -1 }
    const ideaId = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO notes (title, body, archived, "order", created_at, updated_at,
                              kind, status, problem, audience, solution, kill_reason)
           VALUES (?, ?, 0, ?, ?, ?, 'idea', ?, ?, ?, ?, ?)`,
        )
        .run(title, body, m + 1, now, now, status, problem, audience, solution, killReason)
      const id = Number(info.lastInsertRowid)
      const addTag = db.prepare(`INSERT OR IGNORE INTO idea_tags (note_id, tag) VALUES (?, ?)`)
      for (const t of tags) {addTag.run(id, t)}
      return id
    })()
    return c.json(ideaWithMeta(db, ideaId), 201)
  })

  app.get("/:id", (c) => {
    const idea = ideaWithMeta(db, Number(c.req.param("id")))
    return idea ? c.json(idea) : err(c, 404, "idea_not_found")
  })

  /** Partial update: title, body, problem, audience, solution, kill_reason, tags, status. */
  app.put("/:id", async (c) => {
    const ideaId = Number(c.req.param("id"))
    if (!isIdea(db, ideaId)) {return err(c, 404, "idea_not_found")}
    let payload: IdeaPayload
    try {
      payload = await c.req.json<IdeaPayload>()
    } catch {
      return err(c, 400, "bad_json")
    }
    const title = typeof payload.title === "string" ? payload.title : undefined
    const body = typeof payload.body === "string" ? payload.body : undefined
    const problem = typeof payload.problem === "string" ? payload.problem : undefined
    const audience = typeof payload.audience === "string" ? payload.audience : undefined
    const solution = typeof payload.solution === "string" ? payload.solution : undefined
    const killReason = typeof payload.kill_reason === "string" ? payload.kill_reason : undefined
    const tags = payload.tags === undefined ? undefined : parseTags(payload.tags)
    if (payload.tags !== undefined && !tags) {return err(c, 400, "bad_tags")}
    const status = payload.status
    if (status !== undefined && !isIdeaStatus(status)) {
      return err(c, 400, "bad_status")
    }

    const now = new Date().toISOString()
    db.transaction(() => {
      db.prepare(
        `UPDATE notes SET
           title = COALESCE(?, title),
           body = COALESCE(?, body),
           problem = COALESCE(?, problem),
           audience = COALESCE(?, audience),
           solution = COALESCE(?, solution),
           kill_reason = COALESCE(?, kill_reason),
           status = COALESCE(?, status),
           updated_at = ?
         WHERE id = ?`,
      ).run(title ?? null, body ?? null, problem ?? null, audience ?? null, solution ?? null, killReason ?? null, status ?? null, now, ideaId)
      if (tags) {
        db.prepare(`DELETE FROM idea_tags WHERE note_id = ?`).run(ideaId)
        const addTag = db.prepare(`INSERT OR IGNORE INTO idea_tags (note_id, tag) VALUES (?, ?)`)
        for (const t of tags) {addTag.run(ideaId, t)}
      }
    })()
    return c.json(ideaWithMeta(db, ideaId))
  })

  /** Pipeline status change (captured → researching → …). Killing requires a reason; leaving killed clears it. */
  app.post("/:id/status", async (c) => {
    const ideaId = Number(c.req.param("id"))
    if (!isIdea(db, ideaId)) {return err(c, 404, "idea_not_found")}
    let payload: { status?: unknown; kill_reason?: unknown }
    try {
      payload = await c.req.json<{ status?: unknown; kill_reason?: unknown }>()
    } catch {
      return err(c, 400, "bad_json")
    }
    const status = payload?.status
    if (!isIdeaStatus(status)) {
      return err(c, 400, "bad_status")
    }
    const killReason = typeof payload.kill_reason === "string" ? payload.kill_reason.trim() : ""
    if (status === "killed" && killReason.length === 0) {return err(c, 400, "kill_reason_required")}
    db.prepare(`UPDATE notes SET status = ?, kill_reason = ?, updated_at = ? WHERE id = ?`).run(
      status,
      status === "killed" ? killReason : "",
      new Date().toISOString(),
      ideaId,
    )
    return c.json(ideaWithMeta(db, ideaId))
  })

  /** Graduate: the idea row becomes a Ticket on the Board — kind flips to NULL, artifacts/tags ride along. */
  app.post("/:id/graduate", (c) => {
    const ideaId = Number(c.req.param("id"))
    if (!isIdea(db, ideaId)) {return err(c, 404, "idea_not_found")}
    db.prepare(`UPDATE notes SET kind = NULL, status = 'graduated', updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      ideaId,
    )
    return c.json({ ok: true })
  })

  /** Killed ideas leave the Ideas list into a restorable archive (mirror of Note archiving). */
  app.post("/:id/archive", (c) => setArchived(c, db, Number(c.req.param("id")), 1))
  app.post("/:id/unarchive", (c) => setArchived(c, db, Number(c.req.param("id")), 0))

  // ---- Artifacts (append-only; ADR-0003) ----

  /** JSON text artifact. Body: { title?, body, source?, kind?: 'text' }. */
  app.post("/:id/artifacts", async (c) => {
    const ideaId = Number(c.req.param("id"))
    if (!isIdea(db, ideaId)) {return err(c, 404, "idea_not_found")}
    const contentType = c.req.header("content-type") ?? ""
    if (contentType.includes("multipart/form-data")) {
      return createFileArtifact(c, db, ideaId)
    }
    let payload: ArtifactPayload
    try {
      payload = await c.req.json<ArtifactPayload>()
    } catch {
      return err(c, 400, "bad_json")
    }
    const body = typeof payload.body === "string" ? payload.body : undefined
    if (body === undefined) {return err(c, 400, "bad_artifact")}
    const title = typeof payload.title === "string" ? payload.title : ""
    const source = typeof payload.source === "string" ? payload.source : ""
    const kind = payload.kind === undefined ? "text" : payload.kind
    if (kind !== "text") {return err(c, 400, "bad_artifact")}
    const bytes = Buffer.byteLength(body, "utf8")
    if (bytes > MAX_ARTIFACT_BYTES) {return err(c, 413, "artifact_too_large")}
    const now = new Date().toISOString()
    const info = db
      .prepare(
        `INSERT INTO artifacts (note_id, kind, title, source, mime, filename, size, body, data, created_at)
         VALUES (?, 'text', ?, ?, 'text/markdown', '', ?, ?, NULL, ?)`,
      )
      .run(ideaId, title, source, bytes, body, now)
    return c.json(
      db
        .prepare<[number], ArtifactRow>(`SELECT id, note_id, kind, title, source, mime, filename, size, body, created_at FROM artifacts WHERE id = ?`)
        .get(Number(info.lastInsertRowid)),
      201,
    )
  })

  /** List artifacts (metadata only; text bodies included, file blobs never). */
  app.get("/:id/artifacts", (c) => {
    const ideaId = Number(c.req.param("id"))
    if (!isIdea(db, ideaId)) {return err(c, 404, "idea_not_found")}
    const rows = db
      .prepare<[number], ArtifactRow>(
        `SELECT id, note_id, kind, title, source, mime, filename, size, body, created_at
         FROM artifacts WHERE note_id = ? ORDER BY created_at ASC, id ASC`,
      )
      .all(ideaId)
    return c.json({ artifacts: rows })
  })

  /** Download one artifact: text renders inline, files attach with their filename. */
  app.get("/:id/artifacts/:artifactId", (c) => {
    const ideaId = Number(c.req.param("id"))
    const artifactId = Number(c.req.param("artifactId"))
    const row = db
      .prepare<[number, number], ArtifactRow & { data: Buffer | null }>(`SELECT * FROM artifacts WHERE id = ? AND note_id = ?`)
      .get(artifactId, ideaId)
    if (!row) {return err(c, 404, "artifact_not_found")}
    if (row.kind === "text") {
      return c.body(row.body ?? "", 200, { "Content-Type": row.mime || "text/markdown; charset=utf-8" })
    }
    return c.body(Buffer.from(row.data ?? []), 200, {
      "Content-Type": row.mime || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${row.filename.replaceAll('"', "")}"`,
    })
  })

  app.delete("/:id/artifacts/:artifactId", (c) => {
    const ideaId = Number(c.req.param("id"))
    const artifactId = Number(c.req.param("artifactId"))
    const info = db.prepare(`DELETE FROM artifacts WHERE id = ? AND note_id = ?`).run(artifactId, ideaId)
    if (info.changes === 0) {return err(c, 404, "artifact_not_found")}
    return c.json({ ok: true })
  })

  return app
}

/** Multipart file artifact: field `file` (any type, ≤10 MB; agent-written — the UI only offers text). */
async function createFileArtifact(c: Context, db: Database, ideaId: number): Promise<Response> {
  let form: FormData
  try {
    form = await c.req.formData()
  } catch {
    return err(c, 400, "bad_form")
  }
  const file = form.get("file")
  if (file === null || typeof file === "string" || typeof file.arrayBuffer !== "function") {return err(c, 400, "bad_artifact")}
  if (file.size > MAX_ARTIFACT_BYTES) {return err(c, 413, "artifact_too_large")}
  const title = String(form.get("title") ?? file.name)
  const source = String(form.get("source") ?? "")
  const buf = Buffer.from(await file.arrayBuffer())
  const now = new Date().toISOString()
  const info = db
    .prepare(
      `INSERT INTO artifacts (note_id, kind, title, source, mime, filename, size, body, data, created_at)
       VALUES (?, 'file', ?, ?, ?, ?, ?, NULL, ?, ?)`,
    )
    .run(ideaId, title, source, file.type || "application/octet-stream", file.name, buf.byteLength, buf, now)
  return c.json(
    db.prepare(`SELECT id, note_id, kind, title, source, mime, filename, size, created_at FROM artifacts WHERE id = ?`).get(
      Number(info.lastInsertRowid),
    ),
    201,
  )
}

function setArchived(c: Context, db: Database, ideaId: number, flag: 0 | 1): Response {
  if (!isIdea(db, ideaId)) {return err(c, 404, "idea_not_found")}
  db.prepare(`UPDATE notes SET archived = ?, updated_at = ? WHERE id = ?`).run(
    flag,
    new Date().toISOString(),
    ideaId,
  )
  return c.json(ideaWithMeta(db, ideaId))
}
