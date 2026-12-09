import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { Note, Stack } from "../../shared/wire.ts"
import { darken } from "../../shared/wire.ts"
import { renderMarkdown } from "../utils/markdown.ts"
import { X } from "./icons.tsx"
import { useFocusTrap } from "../hooks/useFocusTrap.ts"

export type NoteDraft = { title: string; body: string; stack_ids: Array<number> }

/** Board and Archive share this modal: title, Markdown w/ preview, type-to-create stack multi-select, Archive/Unarchive. */
export function NoteModal({
  note,
  initialStackIds,
  stacks,
  onClose,
  onSave,
  onArchive,
  onCreateStack,
}: {
  note: Note | null
  initialStackIds: Array<number>
  stacks: Array<Stack>
  onClose: () => void
  onSave: (draft: NoteDraft) => Promise<boolean>
  onArchive?: (archived: boolean) => Promise<boolean>
  onCreateStack: (name: string) => Promise<Stack | null>
}): ReactElement {
  const [title, setTitle] = useState(note?.title ?? "")
  const [body, setBody] = useState(note?.body ?? "")
  const [stackIds, setStackIds] = useState<Array<number>>(note?.stack_ids ?? initialStackIds)
  const [query, setQuery] = useState("")
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  useFocusTrap(panelRef)
  const [saveError, setSaveError] = useState(false)

  // Cmd/Ctrl+Shift+X toggles ~~strikethrough~~ on the selection, or the caret's line if nothing is selected.
  function toggleStrikethrough() {
    const el = bodyRef.current
    if (!el) {return}
    const { selectionStart: start, selectionEnd: end } = el
    let from = start
    let to = end
    if (start === end) {
      from = el.value.lastIndexOf("\n", start - 1) + 1
      const nl = el.value.indexOf("\n", from)
      to = nl === -1 ? el.value.length : nl
    } else if (el.value.slice(from - 2, from) === "~~" && el.value.slice(to, to + 2) === "~~") {
      // Selection sits exactly inside existing markers — un-strike rather than double-wrap.
      from -= 2
      to += 2
    }
    const seg = el.value.slice(from, to)
    const struck = seg.startsWith("~~") && seg.endsWith("~~") && seg.length >= 4
    const next = struck
      ? el.value.slice(0, from) + seg.slice(2, -2) + el.value.slice(to)
      : el.value.slice(0, from) + "~~" + seg + "~~" + el.value.slice(to)
    setBody(next)
    const inner: [number, number] = struck ? [from, to - 4] : [from + 2, to + 2]
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(inner[0], inner[1])
    })
  }

  useEffect(() => { titleRef.current?.focus() }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {return onClose()}
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === "x" || e.key === "X")) {
        if (!bodyRef.current || preview) {return}
        e.preventDefault()
        toggleStrikethrough()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose, preview])

  const matches = query.trim().length > 0
    ? stacks.filter((s) => !stackIds.includes(s.id) && s.name.toLowerCase().includes(query.trim().toLowerCase()))
    : []

  /** Reuse an existing stack by name (NOCASE) or create it; returns its id. */
  async function resolveStackId(name: string): Promise<number | null> {
    const trimmed = name.trim()
    if (trimmed.length === 0) {return null}
    const existing = stacks.find((s) => s.name.toLowerCase() === trimmed.toLowerCase())
    const stack = existing ?? (await onCreateStack(trimmed))
    return stack?.id ?? null
  }

  async function addStackByName(name: string): Promise<boolean> {
    const id = await resolveStackId(name)
    if (id === null) {return false}
    setStackIds((cur) => (cur.includes(id) ? cur : [...cur, id]))
    setQuery("")
    return true
  }

  async function save() {
    setBusy(true)
    // A stack name typed but never Enter'd still joins on save.
    let ids = stackIds
    const pendingId = await resolveStackId(query)
    if (pendingId !== null && !ids.includes(pendingId)) {ids = [...ids, pendingId]}
    const ok = await onSave({ title, body, stack_ids: ids })
    setBusy(false)
    if (ok) {onClose()} else {setSaveError(true)}
  }

  // Reorder = move clicked chip to front = it becomes the Primary Stack (color follows).
  function chipClick(sid: number) {
    setStackIds((cur) => [sid, ...cur.filter((x) => x !== sid)])
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[8vh] backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Note" className="flex max-h-[84vh] w-full max-w-2xl flex-col gap-3 rounded-2xl bg-[var(--surface)] p-5 shadow-2xl">
        <div className="flex items-center gap-2">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled"
            className="flex-1 rounded-lg bg-transparent px-1 text-lg font-bold outline-none placeholder:text-[var(--muted)]"
          />
          <button type="button" onClick={onClose} className="text-[var(--muted)] hover:text-[var(--foreground)]" title="Close (Esc)">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {stackIds.map((sid, i) => {
            const s = stacks.find((x) => x.id === sid)
            if (!s) {return null}
            return (
              <span key={sid} className="inline-flex items-center gap-1 rounded-full bg-[var(--background)] px-2 py-0.5 text-xs">
                <span className="size-2 rounded-full" style={{ background: darken(s.color, 0.25) }} />
                <button type="button" onClick={() => chipClick(sid)} title="Make Primary Stack (color)">
                  {s.name}
                  {i === 0 && <span className="ml-1 opacity-60">•primary</span>}
                </button>
                <button type="button" onClick={() => setStackIds((cur) => cur.filter((x) => x !== sid))} title="Remove">
                <X className="size-3" />
                </button>
              </span>
            )
          })}
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                const pick = matches[0]
                if (query.trim().length > 0) {void addStackByName(pick?.name ?? query)}
              }
            }}
            placeholder="add stack…"
            className="w-28 rounded-full border border-[var(--border)] bg-transparent px-2.5 py-0.5 text-xs outline-none focus:w-40"
          />
        </div>
        {matches.length > 0 && (
          <div className="-mt-1 flex flex-wrap gap-1.5 text-xs">
            {matches.slice(0, 6).map((s) => (
              <button type="button"
                key={s.id}
                onClick={() => void addStackByName(s.name)}
                className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                + {s.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-1 flex gap-1 text-xs text-[var(--muted)]">
            <button type="button"
              onClick={() => setPreview(false)}
              className={`rounded-full px-2 py-0.5 ${!preview ? "bg-[var(--background)] font-semibold text-[var(--foreground)]" : ""}`}
            >
              Write
            </button>
            <button type="button"
              onClick={() => setPreview(true)}
              className={`rounded-full px-2 py-0.5 ${preview ? "bg-[var(--background)] font-semibold text-[var(--foreground)]" : ""}`}
            >
              Preview
            </button>
          </div>
          {preview ? (
            <div
              className="md md-preview min-h-52 flex-1 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-sm"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(body) || "<p class='opacity-50'>Nothing to preview.</p>" }}
            />
          ) : (
            <textarea
              ref={bodyRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab") {
                  e.preventDefault()
                  const el = bodyRef.current
                  if (!el) {return}
                  const start = el.selectionStart
                  const end = el.selectionEnd
                  const before = body.slice(0, start)
                  const after = body.slice(end)
                  const next = before + "\t" + after
                  setBody(next)
                  requestAnimationFrame(() => {
                    el.setSelectionRange(start + 1, start + 1)
                  })
                }
              }}
              placeholder="Markdown body…"
              className="min-h-52 flex-1 resize-none rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 font-mono text-sm outline-none focus:border-[var(--muted)]"
            />
          )}
        </div>

        <div className="flex items-center gap-2">
          {onArchive && note && (
            <button type="button"
              onClick={() => {
                void (async () => {
                  setBusy(true)
                  const ok = await onArchive(!note.archived)
                  setBusy(false)
                  if (ok) {onClose()}
                })()
              }}
              className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              {note.archived ? "Unarchive" : "Archive"}
            </button>
          )}
          <button type="button"
            onClick={() => void save()}
            disabled={busy}
            className="ml-auto rounded-full bg-[var(--foreground)] px-4 py-1.5 text-sm font-semibold text-[var(--background)] disabled:opacity-50"
          >
            Save
          </button>
        </div>
        {saveError && (
          <p className="text-xs text-red-600 dark:text-red-400">Save failed — check the connection and try again.</p>
        )}
      </div>
    </div>
  )
}
