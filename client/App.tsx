import { useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import type { BoardState, Idea, IdeaStatus, IdeasState, Note, Stack } from "../shared/wire.ts"
import { ApiError, api } from "./services/api.ts"
import { NoteModal } from './components/NoteModal.tsx';
import type { NoteDraft } from './components/NoteModal.tsx';
import { IdeaModal } from './components/IdeaModal.tsx';
import type { IdeaDraft } from './components/IdeaModal.tsx';
import { StickyCard } from "./components/StickyCard.tsx"
import { StackChips } from "./components/StackChips.tsx"
import { useTheme } from "./hooks/useTheme.ts"
import { Moon, Paperclip, Plus, Sun, X } from "./components/icons.tsx"

type Tab = "board" | "ideas" | "archive"

const STATUS_STYLE: Record<IdeaStatus, string> = {
  captured: "bg-[var(--surface)] text-[var(--muted)]",
  researching: "bg-amber-100 text-amber-800",
  validated: "bg-emerald-100 text-emerald-800",
  killed: "bg-red-100 text-red-700",
  graduated: "bg-sky-100 text-sky-800",
}

export function App(): ReactElement {
  const [board, setBoard] = useState<BoardState | null>(null)
  const [tab, setTab] = useState<Tab>("board")
  const [selectedRaw, setSelected] = useState<Array<number>>([])
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<Note | "new" | null>(null)
  const { dark, toggle } = useTheme()
  const [loadError, setLoadError] = useState<string | null>(null)

  const reload = () => api.board().then(
    (b) => { setBoard(b); setLoadError(null) },
    (error: unknown) => setLoadError(error instanceof ApiError ? error.code : String(error)),
  )
  useEffect(() => { void reload() }, [])

  const byId = useMemo(() => new Map(board?.notes.map((n) => [n.id, n] as const)), [board])
  const stackById = useMemo(() => new Map(board?.stacks.map((s) => [s.id, s] as const)), [board])

  /** Chips list only Stacks with ≥1 Note on the current tab; search and chip selection don't affect chip visibility (it would flicker per keystroke). */
  const chipStacks = useMemo(() => {
    if (!board) {return []}
    const present = new Set<number>()
    for (const n of board.notes) {
      if ((tab === "archive") !== n.archived) {continue}
      for (const sid of n.stack_ids) {present.add(sid)}
    }
    return board.stacks.filter((s) => present.has(s.id))
  }, [board, tab])

  // A selected chip that just hid (tab switch, last note moved) must not keep filtering invisibly.
  // Derived during render instead of a cascading setState effect.
  const visibleStackIds = new Set(chipStacks.map((s) => s.id))
  const selected = selectedRaw.filter((id) => visibleStackIds.has(id))

  /** Tab + chips (AND) + search, over the global order; relative order survives filtering. */
  const visible = useMemo(() => {
    if (!board) {return []}
    const q = query.trim().toLowerCase()
    return board.notes.filter((n) => {
      if ((tab === "archive") !== n.archived) {return false}
      if (selected.length > 0 && !selected.every((sid) => n.stack_ids.includes(sid))) {return false}
      if (q.length > 0 && !(n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))) {return false}
      return true
    })
  }, [board, tab, selected, query])

  /** Drag reorder happens in the full global order; filtered views keep relative order. */
  async function reorder(dragId: number, overId: number) {
    if (!board || dragId === overId) {return}
    const ids = board.notes.map((n) => n.id)
    const from = ids.indexOf(dragId)
    const to = ids.indexOf(overId)
    if (from < 0 || to < 0) {return}
    ids.splice(from, 1)
    ids.splice(to, 0, dragId)
    setBoard({ ...board, notes: ids.map((id) => byId.get(id)).filter((n): n is Note => !!n) })
    try {
      await api.reorder(ids)
    } catch {
      void reload()
    }
  }

  async function saveNote(draft: NoteDraft, note: Note | null): Promise<boolean> {
    try {
      if (note) {await api.updateNote(note.id, draft)}
      else {await api.createNote(draft)}
      await reload()
      return true
    } catch {
      return false
    }
  }

  async function setArchived(note: Note, archived: boolean): Promise<boolean> {
    try {
      if (archived) {await api.archive(note.id)}
      else {await api.unarchive(note.id)}
      await reload()
      return true
    } catch {
      return false
    }
  }

  async function createStack(name: string): Promise<Stack | null> {
    try {
      const stack = await api.createStack(name)
      await reload()
      return stack
    } catch {
      return null
    }
  }

  // ---- Ideas tab ----
  const [ideas, setIdeas] = useState<IdeasState | null>(null)
  const [editingIdea, setEditingIdea] = useState<Idea | "new" | null>(null)
  const [statusFilter, setStatusFilter] = useState<IdeaStatus | "all">("all")
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [showKilled, setShowKilled] = useState(false)

  const reloadIdeas = () => api.ideas().then(
    (s) => { setIdeas(s) },
    (error: unknown) => setLoadError(error instanceof ApiError ? error.code : String(error)),
  )
  useEffect(() => { if (tab === "ideas") {void reloadIdeas()} }, [tab])

  const visibleIdeas = useMemo(() => {
    if (!ideas) {return []}
    const q = query.trim().toLowerCase()
    return ideas.ideas.filter((i) => {
      if (i.status === "killed" && !showKilled) {return false}
      if (statusFilter !== "all" && i.status !== statusFilter) {return false}
      if (tagFilter && !i.tags.some((t) => t.toLowerCase() === tagFilter.toLowerCase())) {return false}
      if (q.length > 0 && !(i.title.toLowerCase().includes(q) || i.body.toLowerCase().includes(q))) {return false}
      return true
    })
  }, [ideas, statusFilter, tagFilter, showKilled, query])

  async function saveIdea(draft: IdeaDraft, idea: Idea | null): Promise<boolean> {
    try {
      if (idea) {await api.updateIdea(idea.id, draft)}
      else {await api.createIdea(draft)}
      await reloadIdeas()
      return true
    } catch {
      return false
    }
  }

  async function setIdeaStatus(idea: Idea, status: IdeaStatus, killReason?: string): Promise<boolean> {
    try {
      await api.setIdeaStatus(idea.id, status, killReason)
      await reloadIdeas()
      return true
    } catch {
      return false
    }
  }

  async function graduateIdea(idea: Idea): Promise<boolean> {
    try {
      await api.graduateIdea(idea.id)
      await reloadIdeas()
      await reload()
      return true
    } catch {
      return false
    }
  }

  async function setIdeaArchived(idea: Idea, archived: boolean): Promise<boolean> {
    try {
      if (archived) {await api.archiveIdea(idea.id)}
      else {await api.unarchiveIdea(idea.id)}
      await reloadIdeas()
      return true
    } catch {
      return false
    }
  }

  const editingNote = editing === "new" ? null : editing

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--background)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <h1 className="text-lg font-bold tracking-tight">Notes</h1>
          <nav className="flex gap-1 text-sm">
            {(["board", "ideas", "archive"] as const).map((t) => (
              <button type="button"
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full border px-3 py-1 text-[13px] capitalize ${tab === t ? "border-[var(--foreground)] bg-[var(--foreground)] font-semibold text-[var(--background)]" : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"}`}
              >
                {t}
              </button>
            ))}
          </nav>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title + body…"
            className="min-w-0 w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-sm outline-none sm:ml-auto sm:w-56 sm:focus:w-72"
          />
        </div>
        {tab === "ideas" ? (
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1.5 px-4 pb-3">
            {(["all", "captured", "researching", "validated", "graduated"] as const).map((s) => (
              <button type="button"
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded-full border px-2.5 py-0.5 text-xs capitalize ${
                  statusFilter === s
                    ? "border-[var(--foreground)] font-semibold"
                    : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {s}
              </button>
            ))}
            {(ideas?.tags ?? []).map((t) => (
              <button type="button"
                key={t}
                onClick={() => setTagFilter((cur) => (cur?.toLowerCase() === t.toLowerCase() ? null : t))}
                className={`rounded-full border px-2.5 py-0.5 text-xs ${
                  tagFilter?.toLowerCase() === t.toLowerCase()
                    ? "border-[var(--foreground)] font-semibold"
                    : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                #{t}
              </button>
            ))}
            <button type="button"
              onClick={() => setShowKilled((v) => !v)}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${
                showKilled
                  ? "border-[var(--foreground)] font-semibold"
                  : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              {showKilled ? "hiding killed" : "show killed"}
            </button>
          </div>
        ) : (
          <StackChips
            stacks={chipStacks}
            selected={selected}
            onToggle={(sid) =>
              setSelected((cur) => (cur.includes(sid) ? cur.filter((x) => x !== sid) : [...cur, sid]))
            }
            onClear={() => setSelected([])}
          />
        )}
      </header>

      <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex flex-col gap-3">
        <button type="button"
          onClick={toggle}
          aria-label="Dark mode"
          aria-pressed={dark}
          title="Toggle theme"
          className="grid size-12 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-xl text-[var(--muted)] shadow-md"
        >
          {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </button>
        <button type="button"
          onClick={() => (tab === "ideas" ? setEditingIdea("new") : setEditing("new"))}
          aria-label={tab === "ideas" ? "Add idea" : "Add note"}
          className="grid size-12 place-items-center rounded-full bg-[var(--foreground)] text-xl font-semibold text-[var(--background)] shadow-md"
        >
          <Plus className="size-5" />
        </button>
      </div>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-[calc(8.5rem+env(safe-area-inset-bottom))]">
        {loadError && (
          <div className="mb-4 flex items-center gap-3 rounded-full border border-red-300 bg-red-50 py-1.5 pl-4 pr-1.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <p className="min-w-0 flex-1 truncate">
              Couldn&apos;t load {tab === "ideas" ? "ideas" : "the board"} ({loadError}).
            </p>
            <button
              type="button"
              onClick={() => {void (tab === "ideas" ? reloadIdeas() : reload())}}
              className="shrink-0 rounded-full border border-current px-3 py-0.5 text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        )}
        {!loadError && (tab === "ideas" ? !ideas : !board) && <SkeletonCards />}
        {tab === "ideas" ? (
          <>
            {ideas && visibleIdeas.length === 0 && (
              <p className="py-16 text-center text-sm text-[var(--muted)]">
                {statusFilter !== "all" || tagFilter || query ? "No ideas match." : "No ideas yet — hit + to capture one."}
              </p>
            )}
            <div className="gap-[14px] columns-[190px]">
              {visibleIdeas.map((idea) => (
                <div key={idea.id} className="mb-[14px] break-inside-avoid">
                  <button type="button"
                    onClick={() => setEditingIdea(idea)}
                    className="paper sticky-card w-full cursor-pointer py-3 pl-[18px] pr-[13px] text-left"
                  >
                    <div className="flex items-start gap-2">
                      <h3 className="m-0 min-w-0 flex-1 break-words text-[13.5px] font-semibold leading-tight">
                        {idea.title || "Untitled idea"}
                      </h3>
                      <span className={`shrink-0 rounded-full px-2 py-px text-[10px] capitalize ${STATUS_STYLE[idea.status]}`}>
                        {idea.status}
                      </span>
                    </div>
                    {idea.problem && (
                      <p className="mt-1 line-clamp-3 text-[12px] leading-[1.45] text-[#57534e]">{idea.problem}</p>
                    )}
                    {idea.status === "killed" && idea.kill_reason && (
                      <p className="mt-1.5 line-clamp-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] leading-snug text-[#292524]" title={idea.kill_reason}>
                        <X className="inline size-2.5 align-[-1px]" /> {idea.kill_reason}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      {idea.tags.map((t) => (
                        <span key={t} className="rounded-full bg-black/[0.08] px-[7px] py-px text-[10px] text-[#44403c]">
                          #{t}
                        </span>
                      ))}
                      {idea.artifact_count > 0 && (
                        <span className="ml-auto inline-flex items-center gap-0.5 text-[10px] text-[#57534e]">
                          <Paperclip className="size-3" /> {idea.artifact_count}
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            {board && visible.length === 0 && (
              <p className="py-16 text-center text-sm text-[var(--muted)]">
                {tab === "archive" ? "Nothing archived." : selected.length > 0 || query ? "No notes match." : "No notes yet — hit + to write one."}
              </p>
            )}
            <div className="gap-[14px] columns-[190px]">
              {visible.map((note) => (
                <div key={note.id} className="mb-[14px] break-inside-avoid">
                  <StickyCard
                    note={note}
                    stacks={note.stack_ids.map((sid) => stackById.get(sid)).filter((s): s is Stack => !!s)}
                    faded={tab === "archive"}
                    draggable={tab === "board"}
                    onOpen={() => setEditing(note)}
                    onDropOn={(dragId) => void reorder(dragId, note.id)}
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      {editing && (
        <NoteModal
          note={editingNote}
          initialStackIds={selected}
          stacks={board?.stacks ?? []}
          onClose={() => setEditing(null)}
          onSave={(draft) => saveNote(draft, editingNote)}
          onArchive={editingNote ? (archived) => setArchived(editingNote, archived) : undefined}
          onCreateStack={createStack}
        />
      )}

      {editingIdea && (
        <IdeaModal
          idea={editingIdea === "new" ? null : editingIdea}
          allTags={ideas?.tags ?? []}
          onClose={() => setEditingIdea(null)}
          onSave={(draft) => saveIdea(draft, editingIdea === "new" ? null : editingIdea)}
          onStatus={(status, killReason) =>
            editingIdea !== "new" ? setIdeaStatus(editingIdea, status, killReason) : Promise.resolve(true)
          }
          onGraduate={() =>
            editingIdea !== "new" ? graduateIdea(editingIdea) : Promise.resolve(false)
          }
          onArchive={(archived) =>
            editingIdea !== "new" ? setIdeaArchived(editingIdea, archived) : Promise.resolve(true)
          }
          onChanged={() => void reloadIdeas()}
        />
      )}
    </div>
  )
}

/** Paper objects arriving: the loading state keeps the board's masonry, shadow, and ribbon. */
function SkeletonCards(): ReactElement {
  return (
    <div className="gap-[14px] columns-[190px]">
      <span className="sr-only">Loading…</span>
      {["h-28", "h-40", "h-32", "h-24", "h-36"].map((h) => (
        <div
          key={h}
          aria-hidden="true"
          className={`paper sticky-card mb-[14px] break-inside-avoid animate-pulse motion-reduce:animate-none ${h}`}
        />
      ))}
    </div>
  )
}
