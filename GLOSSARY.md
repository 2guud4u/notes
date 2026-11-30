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
Any active Note, seen from an agent's side of the glass: work the user assigns to an LLM/omp from the Board. A Ticket carries no extra structure — its body is the task description — and nothing marks it as such; the assignment lives in the conversation, and only the user archives it when done. Agents read the Board; they never write it.
