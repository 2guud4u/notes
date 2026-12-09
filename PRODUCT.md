# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Existing codebase answers it: Hono (Node 22+) JSON API + static serving of the built SPA, SQLite via better-sqlite3; Vite + React 19 + Tailwind 4 SPA; shared snake_case wire types in `shared/wire.ts`. Deploy is docker-compose (Caddy + app) bound to the host's Tailscale IP only.

## Users

Solo developer (the repo owner). Uses the board as their personal capture surface — notes, ideas, and research tracking — with their LLM agent (omp) collaborating over the REST API. Single-user by design: tailnet-only, no accounts.

## Product Purpose

A private capture and research-tracking board. The user writes notes (title + Markdown body) and captures ideas with a pipeline lifecycle (captured → researching → validated → killed → graduated); validated ideas graduate into the board as Tickets. The omp agent reads the board and writes back over REST — creating/editing notes, managing stacks, driving the idea lifecycle, attaching research artifacts — under a tiered-risk approval rule. Success: nothing the user thinks about gets lost, and the agent's research lands on the board where the user can steer it.

## Positioning

The board is a shared surface between the human and their agent: the user owns direction, the agent assists under an approval tier (ADR-0004). Nothing about it is copyable by a generic notes app because the write path is tiered by risk and the API has no undo — the user remains the owner of the board's direction.

## Operating Context

- Single-user, tailnet-only: Caddy binds only the host's Tailscale IP; no auth layer exists or is planned (ADR-0001, ADR-0002).
- Data lives in one SQLite file (`data/notes.db`, bind-mounted `/data`); one backup unit by design, no backups (ADR-0002).
- The agent (omp) operates over the REST API via the `notes-board` skill, not direct SQLite writes (ADR-0004).
- Dev loop: `npm run dev` (tsx API :3210 + vite :5173); checks: `npm run typecheck`, `npm run build`, `npm run smoke` (boots the real app on a temp DB).
- Domain vocabulary is `GLOSSARY.md`; deployment decisions live in `docs/adr/`.

## Capabilities and Constraints

Confirmed:

- Notes: title + Markdown body; many-to-many Stack membership (join order → Primary Stack → sticky color); archivable (the only removal); one global manual drag order, filtered views preserve relative order.
- Stacks: named, NOCASE-unique; color auto-assigned round-robin from the fixed 6-pastel palette; dissolution keeps notes alive.
- Board: masonry (column-flow), single global order; stack chips filter with AND logic; chips for empty stacks on the current tab are hidden.
- Ideas: own tab, never on the Board; pipeline statuses; kill requires a reason (red pill); artifacts append-only (markdown text or ≤10 MB binary file, stored in the DB); graduate moves the row itself to the Board as a Ticket.
- Archive: restorable; notes are never hard-deleted.
- Agent writes tiered by risk (ADR-0004): low-risk (creates, additive edits, reorder, rename) apply freely; destructive (archive, body overwrite, stack delete, kill, artifact delete, graduate) require user approval.
- Constraints: no auth, no backups, no user accounts (deliberate); tailnet-only access is the access control; SQLite single-file is a hard constraint.
- Undecided: none recorded at init.

## Evidence on Hand

- `GLOSSARY.md` — authoritative domain vocabulary.
- `docs/adr/0001..0004` — deployment and product decisions.
- `README.md` — stack, checks, deploy steps, API table.
- `data/notes.db` — live local database (real content).
- No brand assets, logos, or marketing copy exist; none may be fabricated.

## Product Principles

- Nothing is ever hard-deleted: Archive (notes) and Killed (ideas) are restorable resting places.
- The user owns direction: agent writes are tiered by risk and destructive ones require approval (ADR-0004).
- One global order: the Board is one manual order; filters and stacks never reorganize it.
- Single-user, single-box, single-file: tailnet-only, one SQLite file, no accounts, no backups — simplicity is a feature.
- The agent is a first-class writer over REST, never over the database directly.

## Accessibility & Inclusion

No product-specific requirement established at init. Existing signals: light/dark theme (`.dark` variant, `useTheme` hook), sticky paper stays light in both modes (user requirement recorded in `globals.css`).