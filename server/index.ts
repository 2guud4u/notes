import { serve } from "@hono/node-server"
import { createApp } from "./app.ts"
import { openDb } from "./db.ts"

const port = Number(process.env.PORT ?? 3210)
const db = openDb(process.env.DB_PATH ?? "data/notes.db")

serve({ fetch: createApp(db).fetch, port }, () => {
  console.log(`notes api on :${port} (db: ${process.env.DB_PATH ?? "data/notes.db"})`)
})
