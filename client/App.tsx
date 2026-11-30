import { useEffect, useMemo, useState, type ReactElement } from "react"
import type { BoardState, Note, Stack } from "../shared/wire.ts"
import { ApiError, api } from "./services/api.ts"
import { NoteModal, type NoteDraft } from "./components/NoteModal.tsx"
import { StickyCard } from "./components/StickyCard.tsx"
import { StackChips } from "./components/StackChips.tsx"
import { useTheme } from "./hooks/useTheme.ts"

type Tab = "board" | "archive"

export function App(): ReactElement {
  const [board, setBoard] = useState<BoardState | null>(null)
  const [tab, setTab] = useState<Tab>("board")
  const [selected, setSelected] = useState<number[]>([])
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<Note | "new" | null>(null)
  const { dark, toggle } = useTheme()
  const [loadError, setLoadError] = useState<string | null>(null)

  const reload = () => api.board().then(
    (b) => { setBoard(b); setLoadError(null) },
    (e: unknown) => setLoadError(e instanceof ApiError ? e.code : String(e)),
  )
  useEffect(() => { void reload() }, [])

  const byId = useMemo(() => new Map(board?.notes.map((n) => [n.id, n] as const)), [board])
  const stackById = useMemo(() => new Map(board?.stacks.map((s) => [s.id, s] as const)), [board])

  /** Tab + chips (AND) + search, over the global order; relative order survives filtering. */
  const visible = useMemo(() => {
    if (!board) return []
    const q = query.trim().toLowerCase()
    return board.notes.filter((n) => {
      if ((tab === "archive") !== n.archived) return false
      if (selected.length > 0 && !selected.every((sid) => n.stack_ids.includes(sid))) return false
      if (q.length > 0 && !(n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))) return false
      return true
    })
  }, [board, tab, selected, query])

  /** Chips list only Stacks with ≥1 Note on the current tab; search and chip selection don't affect chip visibility (it would flicker per keystroke). */
  const chipStacks = useMemo(() => {
    if (!board) return []
    const present = new Set<number>()
    for (const n of board.notes) {
      if ((tab === "archive") !== n.archived) continue
      for (const sid of n.stack_ids) present.add(sid)
    }
    return board.stacks.filter((s) => present.has(s.id))
  }, [board, tab])

  // A selected chip that just hid (tab switch, last note moved) must not keep filtering invisibly.
  useEffect(() => {
    const ids = new Set(chipStacks.map((s) => s.id))
    setSelected((cur) => {
      const next = cur.filter((id) => ids.has(id))
      return next.length === cur.length ? cur : next
    })
  }, [chipStacks])

  /** Drag reorder happens in the full global order; filtered views keep relative order. */
  async function reorder(dragId: number, overId: number) {
    if (!board || dragId === overId) return
    const ids = board.notes.map((n) => n.id)
    const from = ids.indexOf(dragId)
    const to = ids.indexOf(overId)
    if (from < 0 || to < 0) return
    ids.splice(from, 1)
    ids.splice(to, 0, dragId)
    setBoard({ ...board, notes: ids.map((id) => byId.get(id)!).filter(Boolean) })
    try {
      await api.reorder(ids)
    } catch {
      void reload()
    }
  }

  async function saveNote(draft: NoteDraft, note: Note | null): Promise<boolean> {
    try {
      if (note) await api.updateNote(note.id, draft)
      else await api.createNote(draft)
      await reload()
      return true
    } catch {
      return false
    }
  }

  async function setArchived(note: Note, archived: boolean): Promise<boolean> {
    try {
      if (archived) await api.archive(note.id)
      else await api.unarchive(note.id)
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

  const editingNote = editing === "new" ? null : editing

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--background)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <h1 className="text-lg font-bold tracking-tight">Notes</h1>
          <nav className="flex gap-1 text-sm">
            {(["board", "archive"] as const).map((t) => (
              <button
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
            className="ml-auto min-w-0 w-40 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-sm outline-none focus:w-56 sm:w-56 sm:focus:w-72"
          />
        </div>
        <StackChips
          stacks={chipStacks}
          selected={selected}
          onToggle={(sid) =>
            setSelected((cur) => (cur.includes(sid) ? cur.filter((x) => x !== sid) : [...cur, sid]))
          }
          onClear={() => setSelected([])}
        />
      </header>

      <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex flex-col gap-3">
        <button
          onClick={toggle}
          aria-label="Dark mode"
          aria-pressed={dark}
          title="Toggle theme"
          className="grid size-12 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-xl text-[var(--muted)] shadow-md"
        >
          {dark ? "☀" : "☾"}
        </button>
        <button
          onClick={() => setEditing("new")}
          aria-label="Add note"
          className="grid size-12 place-items-center rounded-full bg-[var(--foreground)] text-xl font-semibold text-[var(--background)] shadow-md"
        >
          +
        </button>
      </div>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-[calc(8.5rem+env(safe-area-inset-bottom))]">
        {loadError && (
          <p className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            Failed to load board ({loadError}).
          </p>
        )}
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
    </div>
  )
}
