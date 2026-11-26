# Notes

Private sticky-note board, tailnet-only. Notes = title + Markdown body, groupable into Stacks
(join order → Primary Stack → sticky color), archivable, one global drag order. Domain
vocabulary: `GLOSSARY.md`. Deployment decisions: `docs/adr/`.

## Stack

- **server/** — Hono (Node) JSON API + static serving of the built SPA, SQLite via better-sqlite3.
- **client/** — Vite + React 19 + Tailwind 4 SPA.
- **shared/** — wire types both sides compile against (snake_case end to end).

## Develop

```bash
npm install
npm run dev        # tsx watch API :3210 + vite :5173 (proxies /api)
```

## Checks

```bash
npm run typecheck
npm run build      # SPA → dist/client, server → dist/server
npm run smoke      # boots the real app on a temp DB, exercises the whole API
```

## Deploy

The stack is `caddy` + `notes` (docker-compose.yml). Caddy binds only the host's tailscale IP
(`${TAILSCALE_IP}:443`, set via `docker-compose.yml`) and terminates TLS from an LE cert issued
via Cloudflare DNS-01 (ADR-0001: the public A record is **unproxied**; the 100.x CGNAT address is
unroutable off-tailnet).

One-time human steps (Cloudflare dashboard — no API creds live in repos):

```bash
./scripts/setup.sh   # wizard: CF DNS API token + grey-cloud A record → <your-tailscale-ip>
```

Then from your laptop:

```bash
rsync -az --delete --exclude node_modules --exclude dist --exclude data --exclude .env . <host>:notes/
ssh <host> 'cd notes && docker compose up -d --build'
open https://<your-hostname>   # from a device on the tailnet
```

Data lives at `<host>:<data-dir>/notes.db` (bind-mounted `/data`). No backups by design.

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/board` | all notes (global order) + stacks |
| POST | `/api/notes` | `{title?, body?, stack_ids?}` |
| PUT | `/api/notes/:id` | partial update; `stack_ids` replaces membership + order |
| POST | `/api/notes/:id/archive` \| `/unarchive` | Archive is the only removal |
| POST | `/api/notes/order` | `{ordered_ids}` — full global order |
| POST | `/api/stacks` | `{name}`; color auto-assigned from the palette |
| PUT | `/api/stacks/:id` | rename (NOCASE-unique) |
| DELETE | `/api/stacks/:id` | dissolve; notes survive, just unlinked |
