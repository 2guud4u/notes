# Glossary

## Notes

Domain for the private notes board (notes.<your-domain>).

### Note
A single unit of note-taking: a title plus a Markdown body. The atomic thing a user writes.

### Stack
A named grouping of Notes. A Note may belong to any number of Stacks (many-to-many); a Note with no Stack is **Unstacked**. Stacks never contain Notes that are Archived.

### Primary Stack
The first Stack a Note joined. It alone determines the Note's sticky color. Reordering a Note's Stacks reassigns the Primary Stack and therefore the color.

### Sticky Color
One of a fixed palette of pastel sticky-note colors. A Note displays its Primary Stack's Sticky Color; a Note never picks its own color.

### Board
The main view: all active Notes in one masonry (column-flow) layout in a single manual global order (drag to reorder; filtered views preserve that relative order). Stack chips filter the Board — selecting a Stack shows ONLY Notes in that Stack (AND logic across multi-stack notes); chips for Stacks with no Notes on the current tab are hidden. Not organized into Stack sections.

### Archive
The restorable resting place for Notes the user is finished with. An Archived Note leaves the Board, can be viewed and unarchived back into its Stacks. Notes are never hard-deleted; Archiving is the only removal.

### Ticket
An Idea that has been Graduated, or an active Note assigned to an LLM/omp as work. Seen from the agent's side of the glass: the Board is where Tickets live. Agents read the Board and may now write back over the REST API — creating/editing Notes, managing Stacks, driving the Idea lifecycle, and attaching Artifacts — under a tiered-risk rule: low-risk writes (creates, additive edits, reorder, rename) apply freely; destructive ones (archive, body overwrite, stack delete, kill, artifact delete, graduate) require the user's approval first. The API has no undo, so the user remains the owner of the board's direction.

### Idea
A captured concept with a lifecycle, stored in its own Ideas tab and never shown on the Board. An Idea carries a pipeline status (captured → researching → validated → killed → graduated), structured capture fields, tags, and an append-only list of Artifacts.

### Artifact
A research or evidence document attached to one Idea: either a markdown text artifact or a binary file artifact (up to 10 MB, stored in the database), each with a title, kind, source, and timestamp. Artifacts accumulate over an Idea's life (append-only). An agent (omp) writes any file type via the API; in the app the user creates text artifacts in an inline editor and uploads text files only — binaries never originate from the user.

### Graduate
The act of moving a validated Idea out of the Ideas tab and into the Board as a Ticket. In this model the Idea row becomes the Ticket — it is not copied — so its Artifacts and tags travel with it.

### Killed
The terminal status for an Idea the user has decided against. Killing requires a reason; the reason shows as a red pill on the idea card. A Killed Idea leaves the Ideas list into a Killed archive (restorable), mirroring how Notes archive; nothing is ever hard-deleted.

