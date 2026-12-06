# Notes app is a self-hosted Hono + SQLite container on the tailnet

The private notes board needs writes, which a static Cloudflare export cannot do. Options were
Cloudflare Worker + D1 (+ Access) vs. self-hosting on our tailnet. We chose a new repo shipping one
Docker Compose stack (Caddy + a Hono app serving a Vite/React SPA and JSON API, SQLite via
better-sqlite3) on the same host that already runs the rest of the tailnet services, matching the
tailnet-IP DNS pattern of ADR-0001.

SQLite on the host was picked over D1 specifically so a future local LLM can read the notes
database directly on the same box (or over the tailnet) with sqlite3, with no API or export layer
built today. Rejected: Next.js on the same host (SSR buys nothing for single-user CRUD),
Next/Worker on Cloudflare (no tailnet-only enforcement; LLM access would need an API). No backups,
no user accounts, and no LLM interface are in scope deliberately. Attachments were originally out of
scope too; ADR-0003 reopens that for Idea artifacts only — binary research files (≤10 MB) are stored
as BLOBs in the same SQLite file, so the one-backup-unit property holds.
