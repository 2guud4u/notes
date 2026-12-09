# omp writes the notes board over REST, tiered by risk

ADR-0002 declared "no LLM interface in scope deliberately" and chose SQLite specifically so a
future local LLM could read the database directly with `sqlite3`, with no API or export layer
built. That stance is now reversed: omp (the agent) writes the board — creating/editing Notes,
managing Stacks, driving the Idea lifecycle, and attaching Artifacts — over the **existing REST
API**, not by touching `notes.db` directly.

We picked REST over direct-SQLite writes because the API already enforces the invariants the
domain depends on: `stack_ids` validation, the full-global-order contract on reorder, the
`kind` discriminator separating Notes from Ideas in the same table, kill-reason-required on
Idea death, and the 10 MB artifact cap. Direct SQLite writes would bypass every one of those and
risk WAL/concurrency conflicts with the running Hono server on the same box. The tailnet-only
gate (ADR-0001) is the access control; no auth layer is added.

Writes are **tiered by risk** because the API has no undo. Low-risk operations (creates, additive
body edits, reorder, stack rename) apply without confirmation. Destructive or irreversible ones
(archive a Note, overwrite a Note body, delete a Stack, kill an Idea, archive an Idea, delete an
Artifact, graduate an Idea) require the user's approval before omp applies them, and omp reads the
item back afterward to confirm the API accepted it. The user remains the owner of the board's
direction; omp assists.

Consequence: the `notes-tickets` skill (read-only, "archiving is the user's act") is replaced by
the `notes-board` skill, which documents the full read/write surface and the tier boundary. The
GLOSSARY's Ticket definition is updated to reflect that agents may write, under the tiered rule.
The "no LLM interface" clause in ADR-0002 is superseded by this decision for writes; ADR-0002's
SQLite-for-direct-reads rationale still holds for any future read-only tooling, but the write path
is REST, not SQLite.