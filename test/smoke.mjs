/** End-to-end smoke: boots the real app on an ephemeral port against a temp DB,
 *  exercises notes CRUD, stacks, primary-color reassignment, order, archive. Run: npm run smoke */
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { serve } from "@hono/node-server"
import { createApp } from "../dist/server/app.js"
import { openDb } from "../dist/server/db.js"

const dir = mkdtempSync(path.join(tmpdir(), "notes-smoke-"))
const db = openDb(path.join(dir, "notes.db"))
const server = await new Promise((resolve) => {
  const s = serve({ fetch: createApp(db).fetch, port: 0 }, () => resolve(s))
})
const base = `http://127.0.0.1:${server.address().port}`

let failures = 0
function check(label, cond) {
  if (cond) console.log(`ok   ${label}`)
  else {
    failures += 1
    console.error(`FAIL ${label}`)
  }
}
async function req(method, p, body) {
  const res = await fetch(base + p, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: res.status, data: await res.json().catch(() => null) }
}

try {
  const s1 = await req("POST", "/api/stacks", { name: "Work" })
  check("stack created with palette color", s1.status === 201 && /^#[0-9a-f]{6}$/.test(s1.data.color))
  const s2 = await req("POST", "/api/stacks", { name: "Ideas" })
  check("second stack gets next palette color", s2.status === 201 && s2.data.color !== s1.data.color)
  check("duplicate stack name refused", (await req("POST", "/api/stacks", { name: "work" })).status === 409)

  const n1 = await req("POST", "/api/notes", { title: "First", body: "# hi\n- a\n- b", stack_ids: [s2.data.id, s1.data.id] })
  check("note created at bottom, join order kept", n1.status === 201 && n1.data.order === 0 && n1.data.stack_ids.join() === `${s2.data.id},${s1.data.id}`)
  const n2 = await req("POST", "/api/notes", { title: "Second", body: "x" })
  check("unstacked note has empty stack_ids", n2.data.stack_ids.length === 0 && n2.data.order === 1)

  const flip = await req("PUT", `/api/notes/${n1.data.id}`, { stack_ids: [s1.data.id, s2.data.id] })
  check("reorder stacks reassigns primary", flip.data.stack_ids[0] === s1.data.id)
  check("unknown stack id rejected", (await req("PUT", `/api/notes/${n1.data.id}`, { stack_ids: [9999] })).status === 400)

  const board = await req("GET", "/api/board")
  check("board order + stacks", board.data.notes.map((n) => n.title).join() === "First,Second" && board.data.stacks.length === 2)

  const reordered = await req("POST", "/api/notes/order", { ordered_ids: [n2.data.id, n1.data.id] })
  const board2 = await req("GET", "/api/board")
  check("global reorder persists", reordered.status === 200 && board2.data.notes.map((n) => n.title).join() === "Second,First")
  check("partial order rejected", (await req("POST", "/api/notes/order", { ordered_ids: [n1.data.id] })).status === 400)

  const arch = await req("POST", `/api/notes/${n1.data.id}/archive`, {})
  check("archive flips flag", arch.data.archived === true)
  const miss = await req("POST", "/api/notes/9999/archive", {})
  check("archive unknown note 404", miss.status === 404 && miss.data.error === "note_not_found")
  const un = await req("POST", `/api/notes/${n1.data.id}/unarchive`, {})
  check("unarchive restores", un.data.archived === false)

  const dissolve = await req("DELETE", `/api/stacks/${s2.data.id}`)
  const board3 = await req("GET", "/api/board")
  const still = board3.data.notes.find((n) => n.id === n1.data.id)
  check("dissolving stack unlinks but keeps note", dissolve.status === 200 && !still.stack_ids.includes(s2.data.id))

  check("update merges partial fields", (await req("PUT", `/api/notes/${n2.data.id}`, { title: "Renamed" })).data.body === "x")
  check("bad json handled", (await fetch(`${base}/api/notes`, { method: "POST", body: "{" })).status === 400)
  check("api 404 is json", (await req("GET", "/api/nope")).data?.error === "not_found")
} finally {
  server.close()
  rmSync(dir, { recursive: true, force: true })
}

console.log(failures === 0 ? "SMOKE PASS" : `SMOKE FAIL (${failures})`)
process.exit(failures === 0 ? 0 : 1)
