# Ideas extend the notes table, not a separate table

The Ideas tab needs lifecycle structure (pipeline status, capture fields, tags, artifacts) that Notes deliberately lack. We extend `notes` with nullable `kind`/`status` columns instead of creating an `ideas` table, so Graduating an Idea is flipping `kind` to a Ticket on the same row — artifacts, tags, and history travel with it, no copy step. Rejected: a separate `ideas` table, which keeps the glossary pure (Idea ≠ Note) but forces graduation to copy rows and leaves artifacts stranded on the dead idea. Consequence: Board and Archive queries must filter `kind IS NULL`, and the Ticket definition now includes graduated ideas.

Artifact files are stored as BLOBs in the same SQLite database (≤10 MB per file), not on disk: the
DB stays the single backup unit and the tailnet LLM reader keeps working unchanged. Upload paths are
asymmetric by design — an agent (omp) writes any file type via the API, while in the app the user
creates text artifacts in an inline editor and uploads text files only; binaries never originate
from the user. This reopens ADR-0002's "no
attachments" clause for Idea artifacts only.