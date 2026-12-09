import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { Artifact, Idea, IdeaStatus } from "../../shared/wire.ts"
import { IDEA_STATUSES } from "../../shared/wire.ts"
import { api } from "../services/api.ts"
import { FileText, Paperclip, X } from "./icons.tsx"
import { useFocusTrap } from "../hooks/useFocusTrap.ts"

export type IdeaDraft = {
  title: string
  body: string
  problem: string
  audience: string
  solution: string
  tags: Array<string>
}

const STATUS_LABEL: Record<IdeaStatus, string> = {
  captured: "Captured",
  researching: "Researching",
  validated: "Validated",
  killed: "Killed",
  graduated: "Graduated",
}

function isIdeaStatus(v: unknown): v is IdeaStatus {
  return typeof v === "string" && IDEA_STATUSES.some((s) => s === v)
}

/** Ideas tab modal: structured capture, Markdown body, tags, status, artifacts (text editor + text-file upload), graduate/archive. */
export function IdeaModal({
  idea,
  allTags,
  onClose,
  onSave,
  onStatus,
  onGraduate,
  onArchive,
  onChanged,
}: {
  idea: Idea | null
  allTags: Array<string>
  onClose: () => void
  onSave: (draft: IdeaDraft) => Promise<boolean>
  onStatus: (status: IdeaStatus, killReason?: string) => Promise<boolean>
  onGraduate: () => Promise<boolean>
  onArchive: (archived: boolean) => Promise<boolean>
  onChanged: () => void
}): ReactElement {
  const [title, setTitle] = useState(idea?.title ?? "")
  const [body, setBody] = useState(idea?.body ?? "")
  const [problem, setProblem] = useState(idea?.problem ?? "")
  const [audience, setAudience] = useState(idea?.audience ?? "")
  const [solution, setSolution] = useState(idea?.solution ?? "")
  const [tags, setTags] = useState<Array<string>>(idea?.tags ?? [])
  const [tagQuery, setTagQuery] = useState("")
  const [status, setStatus] = useState<IdeaStatus>(idea?.status ?? "captured")
  const [killPrompt, setKillPrompt] = useState<string | null>(null)
  const [artifacts, setArtifacts] = useState<Array<Artifact> | null>(null)
  const [editingArtifact, setEditingArtifact] = useState<Artifact | "new" | null>(null)
  const [artifactTitle, setArtifactTitle] = useState("")
  const [artifactBody, setArtifactBody] = useState("")
  const [busy, setBusy] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  useFocusTrap(panelRef)
  const [saveError, setSaveError] = useState(false)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !editingArtifact) {onClose()}
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose, editingArtifact])

  // Artifacts load only for existing ideas (a new idea has none yet).
  useEffect(() => {
    if (!idea) {return}
    let alive = true
    void api.ideaArtifacts(idea.id).then(
      (r) => alive && setArtifacts(r.artifacts),
      () => alive && setArtifacts([]),
    )
    return () => {
      alive = false
    }
  }, [idea])

  const tagMatches = tagQuery.trim()
    ? allTags.filter(
        (t) => !tags.some((x) => x.toLowerCase() === t.toLowerCase()) && t.toLowerCase().includes(tagQuery.trim().toLowerCase()),
      )
    : []

  function addTag(name: string) {
    const t = name.trim()
    if (!t || tags.some((x) => x.toLowerCase() === t.toLowerCase())) {return}
    setTags((cur) => [...cur, t])
    setTagQuery("")
  }

  async function save() {
    setBusy(true)
    const ok = await onSave({ title, body, problem, audience, solution, tags })
    setBusy(false)
    if (ok) {onClose()} else {setSaveError(true)}
  }

  async function changeStatus(next: IdeaStatus) {
    if (next === "killed") {
      // Killing requires a reason — prompt before committing.
      setKillPrompt(idea?.kill_reason ?? "")
      return
    }
    setStatus(next)
    if (idea && (await onStatus(next))) {onChanged()}
  }

  async function confirmKill() {
    const reason = (killPrompt ?? "").trim()
    if (!idea || reason.length === 0) {return}
    setBusy(true)
    const ok = await onStatus("killed", reason)
    setBusy(false)
    if (ok) {
      setStatus("killed")
      setKillPrompt(null)
      onChanged()
    }
  }

  async function saveArtifact() {
    if (!idea || artifactBody.trim().length === 0) {return}
    setBusy(true)
    const ok = await api
      .createTextArtifact(idea.id, { title: artifactTitle, body: artifactBody })
      .then(() => true, () => false)
    setBusy(false)
    if (ok) {
      setEditingArtifact(null)
      setArtifactTitle("")
      setArtifactBody("")
      onChanged()
      const r = await api.ideaArtifacts(idea.id)
      setArtifacts(r.artifacts)
    }
  }

  async function uploadTextFile(file: File) {
    if (!idea) {return}
    if (!file.type.startsWith("text/") && !/\.(md|markdown|txt)$/i.test(file.name)) {return}
    setBusy(true)
    const ok = await api.uploadArtifact(idea.id, file).then(() => true, () => false)
    setBusy(false)
    if (ok) {
      onChanged()
      const r = await api.ideaArtifacts(idea.id)
      setArtifacts(r.artifacts)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[8vh] backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && !editingArtifact && onClose()}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Idea" className="flex max-h-[84vh] w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-2xl bg-[var(--surface)] p-5 shadow-2xl">
        <div className="flex items-center gap-2">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Idea title"
            className="flex-1 rounded-lg bg-transparent px-1 text-lg font-bold outline-none placeholder:text-[var(--muted)]"
          />
          <select
            value={status}
            onChange={(e) => {
              const next = e.target.value
              if (isIdeaStatus(next)) {void changeStatus(next)}
            }}
            className="rounded-full border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-xs"
            title="Pipeline status"
          >
            {IDEA_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <button type="button" onClick={onClose} className="text-[var(--muted)] hover:text-[var(--foreground)]" title="Close (Esc)">
            <X className="size-4" />
          </button>
        </div>

        {killPrompt !== null && (
          <div className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-950/40">
            <label className="text-xs font-semibold text-red-700 dark:text-red-400" htmlFor="kill-reason">
              Why are you killing this idea?
            </label>
            <textarea
              id="kill-reason"
              value={killPrompt}
              onChange={(e) => setKillPrompt(e.target.value)}
              placeholder="e.g. market already saturated, no feasible monetization…"
              rows={2}
              className="resize-none rounded-lg border border-red-900/50 bg-[var(--background)] p-2 text-sm text-[var(--foreground)] outline-none focus:border-red-500"
            />
            <div className="flex gap-2">
              <button type="button"
                onClick={() => void confirmKill()}
                disabled={busy || killPrompt.trim().length === 0}
                className="rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
              >
                Kill idea
              </button>
              <button type="button"
                onClick={() => setKillPrompt(null)}
                className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--muted)]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ["Problem", problem, setProblem, "What problem does this solve?"],
              ["Audience", audience, setAudience, "Who is it for?"],
              ["Rough solution", solution, setSolution, "Ballpark how it works"],
            ] as const
          ).map(([label, value, set, placeholder]) => (
            <label key={label} className="flex flex-col gap-1 text-xs text-[var(--muted)]">
              {label}
              <textarea
                value={value}
                onChange={(e) => set(e.target.value)}
                placeholder={placeholder}
                rows={2}
                className="resize-none rounded-lg border border-[var(--border)] bg-[var(--background)] p-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--muted)]"
              />
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-full bg-[var(--background)] px-2 py-0.5 text-xs">
              {t}
              <button type="button" onClick={() => setTags((cur) => cur.filter((x) => x !== t))} title="Remove tag">
              <X className="size-3" />
              </button>
            </span>
          ))}
          <input
            value={tagQuery}
            onChange={(e) => setTagQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                addTag(tagMatches[0] ?? tagQuery)
              }
            }}
            placeholder="add tag…"
            className="w-28 rounded-full border border-[var(--border)] bg-transparent px-2.5 py-0.5 text-xs outline-none focus:w-40"
          />
        </div>
        {tagMatches.length > 0 && (
          <div className="-mt-1 flex flex-wrap gap-1.5 text-xs">
            {tagMatches.slice(0, 6).map((t) => (
              <button type="button"
                key={t}
                onClick={() => addTag(t)}
                className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                + {t}
              </button>
            ))}
          </div>
        )}

        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Notes, thoughts, research questions…"
          rows={5}
          className="resize-none rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 font-mono text-sm outline-none focus:border-[var(--muted)]"
        />

        {idea && (
          <section className="flex flex-col gap-2 rounded-xl border border-[var(--border)] p-3">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold">Artifacts</h4>
              <span className="text-xs text-[var(--muted)]">
                {artifacts ? `${artifacts.length} attached` : "loading…"}
              </span>
              <div className="ml-auto flex gap-1.5">
                <button type="button"
                  onClick={() => {
                    setEditingArtifact("new")
                    setArtifactTitle("")
                    setArtifactBody("")
                  }}
                  className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-xs hover:text-[var(--foreground)]"
                >
                  + text artifact
                </button>
                <label className="cursor-pointer rounded-full border border-[var(--border)] px-2.5 py-0.5 text-xs hover:text-[var(--foreground)]">
                  + upload text file
                  <input
                    type="file"
                    accept="text/*,.md,.markdown,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) {void uploadTextFile(f)}
                      e.target.value = ""
                    }}
                  />
                </label>
              </div>
            </div>

            {editingArtifact && (
              <div className="flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] p-2">
                <input
                  value={artifactTitle}
                  onChange={(e) => setArtifactTitle(e.target.value)}
                  placeholder="Artifact title (e.g. Market research — competitors)"
                  className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-sm outline-none"
                />
                <textarea
                  value={artifactBody}
                  onChange={(e) => setArtifactBody(e.target.value)}
                  placeholder="Markdown body…"
                  rows={6}
                  className="resize-none rounded border border-[var(--border)] bg-[var(--surface)] p-2 font-mono text-sm outline-none"
                />
                <div className="flex gap-2">
                  <button type="button"
                    onClick={() => void saveArtifact()}
                    disabled={busy || artifactBody.trim().length === 0}
                    className="rounded-full bg-[var(--foreground)] px-3 py-1 text-xs font-semibold text-[var(--background)] disabled:opacity-50"
                  >
                    Save artifact
                  </button>
                  <button type="button"
                    onClick={() => setEditingArtifact(null)}
                    className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--muted)]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {artifacts?.map((a) => (
              <div key={a.id} className="flex items-center gap-2 text-sm">
                <span className="inline-flex text-[var(--muted)]">{a.kind === "file" ? <Paperclip className="size-3.5" /> : <FileText className="size-3.5" />}</span>
                <a
                  href={api.artifactUrl(idea.id, a.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 truncate underline decoration-dotted hover:text-[var(--accent,inherit)]"
                  title={a.kind === "file" ? `${a.mime}, ${a.size} bytes` : "Open artifact"}
                >
                  {a.title || a.filename || "Untitled artifact"}
                </a>
                <span className="text-xs text-[var(--muted)]">
                  {a.kind === "file" ? `${(a.size / 1024).toFixed(0)} KB · ` : ""}
                  {new Date(a.created_at).toLocaleDateString()}
                </span>
                <button type="button"
                  onClick={() => {
                    void (async () => {
                      await api.deleteArtifact(idea.id, a.id)
                      onChanged()
                      const r = await api.ideaArtifacts(idea.id)
                      setArtifacts(r.artifacts)
                    })()
                  }}
                  className="text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
                  title="Delete artifact"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
            {artifacts?.length === 0 && !editingArtifact && (
              <p className="text-xs text-[var(--muted)]">
                No artifacts yet — ask omp to do market research, or add a text artifact above.
              </p>
            )}
          </section>
        )}

        <div className="flex items-center gap-2">
          {idea && (
            <>
              <button type="button"
                onClick={() => {
                  void (async () => {
                    setBusy(true)
                    const ok = await onGraduate()
                    setBusy(false)
                    if (ok) {onClose()}
                  })()
                }}
                disabled={busy || status === "graduated"}
                className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm hover:text-[var(--foreground)] disabled:opacity-50"
                title="Move to the Board as a Ticket"
              >
                Graduate → Board
              </button>
              <button type="button"
                onClick={() => {
                  void (async () => {
                    setBusy(true)
                    const ok = await onArchive(!idea.archived)
                    setBusy(false)
                    if (ok) {onClose()}
                  })()
                }}
                className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                {idea.archived ? "Unarchive" : "Archive"}
              </button>
            </>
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
