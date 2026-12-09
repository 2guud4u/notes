/** End-to-end smoke: boots the real app on an ephemeral port against a temp DB,
 *  exercises notes CRUD, stacks, primary-color reassignment, order, archive,
 *  and the Ideas feature (pipeline, tags, artifacts, graduate). Run: npm run smoke */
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
  if (cond) {console.log(`ok   ${label}`)}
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

  // ---- Ideas (ADR-0003) ----
  const i1 = await req("POST", "/api/ideas", {
    title: "Idea one",
    problem: "p1",
    audience: "a1",
    solution: "s1",
    tags: ["alpha", "beta"],
  })
  check("idea created with status captured", i1.status === 201 && i1.data.kind === "idea" && i1.data.status === "captured")
  check("idea capture fields + tags persisted", i1.data.problem === "p1" && i1.data.tags.join() === "alpha,beta")
  check("idea hidden from board", !(await req("GET", "/api/board")).data.notes.some((n) => n.id === i1.data.id))

  const ideas = await req("GET", "/api/ideas")
  check("ideas list + tag vocabulary", ideas.data.ideas.length === 1 && ideas.data.tags.join() === "alpha,beta")

  const st = await req("POST", `/api/ideas/${i1.data.id}/status`, { status: "researching" })
  check("status change persists", st.data.status === "researching")
  check("bad status rejected", (await req("POST", `/api/ideas/${i1.data.id}/status`, { status: "nope" })).status === 400)

  const art = await req("POST", `/api/ideas/${i1.data.id}/artifacts`, {
    title: "Market research",
    body: "# Report\n- competitors: 3",
    source: "omp",
  })
  check("text artifact created", art.status === 201 && art.data.kind === "text" && art.data.body.includes("competitors"))
  check("artifact count on idea", (await req("GET", `/api/ideas/${i1.data.id}`)).data.artifact_count === 1)

  const form = new FormData()
  form.set("file", new File([new Uint8Array([1, 2, 3, 4])], "data.bin", { type: "application/octet-stream" }))
  const up = await fetch(`${base}/api/ideas/${i1.data.id}/artifacts`, { method: "POST", body: form })
  const upData = await up.json()
  check("file artifact uploaded", up.status === 201 && upData.kind === "file" && upData.size === 4)

  const dl = await fetch(`${base}/api/ideas/${i1.data.id}/artifacts/${upData.id}`)
  const dlBytes = new Uint8Array(await dl.arrayBuffer())
  check("file artifact downloads with attachment header", dl.status === 200 && dl.headers.get("content-disposition")?.includes("data.bin") && dlBytes.join() === "1,2,3,4")

  const tooBig = new FormData()
  tooBig.set("file", new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.bin"))
  check("oversized artifact rejected", (await fetch(`${base}/api/ideas/${i1.data.id}/artifacts`, { method: "POST", body: tooBig })).status === 413)

  const del = await req("DELETE", `/api/ideas/${i1.data.id}/artifacts/${upData.id}`)
  check("artifact deleted", del.status === 200 && (await req("GET", `/api/ideas/${i1.data.id}`)).data.artifact_count === 1)

  const grad = await req("POST", `/api/ideas/${i1.data.id}/graduate`, {})
  const board4 = await req("GET", "/api/board")
  const gradNote = board4.data.notes.find((n) => n.id === i1.data.id)
  check("graduate moves idea to board as ticket", grad.status === 200 && !!gradNote && gradNote.title === "Idea one")
  check("graduated idea leaves ideas list", !(await req("GET", "/api/ideas")).data.ideas.some((i) => i.id === i1.data.id))

  const i2 = await req("POST", "/api/ideas", { title: "Doomed" })
  check("kill without reason rejected", (await req("POST", `/api/ideas/${i2.data.id}/status`, { status: "killed" })).status === 400)
  const kill = await req("POST", `/api/ideas/${i2.data.id}/status`, { status: "killed", kill_reason: "market saturated" })
  check("kill with reason persists", kill.status === 200 && kill.data.status === "killed" && kill.data.kill_reason === "market saturated")
  const killed = await req("POST", `/api/ideas/${i2.data.id}/archive`, {})
  check("killed idea archives (restorable)", killed.data.archived === true)
  const unkill = await req("POST", `/api/ideas/${i2.data.id}/unarchive`, {})
  check("unarchive restores killed idea", unkill.data.archived === false && unkill.data.status === "killed" && unkill.data.kill_reason === "market saturated")
  const revive = await req("POST", `/api/ideas/${i2.data.id}/status`, { status: "captured" })
  check("leaving killed clears reason", revive.data.status === "captured" && revive.data.kill_reason === "")

  check("bad tags rejected", (await req("POST", "/api/ideas", { title: "x", tags: ["a", "a"] })).status === 400)
  check("idea 404 is json", (await req("GET", "/api/ideas/9999")).data?.error === "idea_not_found")
} finally {
  server.close()
  rmSync(dir, { recursive: true, force: true })
}

console.log(failures === 0 ? "SMOKE PASS" : `SMOKE FAIL (${failures})`)
process.exit(failures === 0 ? 0 : 1)
