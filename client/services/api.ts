import type { Artifact, BoardState, Idea, IdeasState, Note, Stack } from "../../shared/wire.ts"

/** The whole API surface; every response carries snake_case wire types. */

/**
 * Wire-trust boundary. Every route serializes the shared/wire.ts types and
 * each caller names its response type, so the parsed body is trusted to match
 * T. The casts below are the boundary contract, not runtime guarantees;
 * typescript/no-unsafe-type-assertion stays off for this file only.
 */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  })
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const code = errorFrom(data) ?? `http_${res.status}`
    throw new ApiError(code, res.status)
  }
  return data as T
}

/** Narrows an untrusted JSON body to its snake_case error code, if present. */
function errorFrom(data: unknown): string | undefined {
  if (typeof data === "object" && data !== null && "error" in data && typeof data.error === "string") {
    return data.error
  }
  return undefined
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code)
  }
}

export const api = {
  board: () => request<BoardState>("/board"),
  createNote: (input: { title: string; body: string; stack_ids: Array<number> }) =>
    request<Note>("/notes", { method: "POST", body: JSON.stringify(input) }),
  updateNote: (
    id: number,
    input: { title?: string; body?: string; stack_ids?: Array<number> },
  ) => request<Note>(`/notes/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  archive: (id: number) => request<Note>(`/notes/${id}/archive`, { method: "POST" }),
  unarchive: (id: number) => request<Note>(`/notes/${id}/unarchive`, { method: "POST" }),
  reorder: (orderedIds: Array<number>) =>
    request<{ ok: true }>("/notes/order", { method: "POST", body: JSON.stringify({ ordered_ids: orderedIds }) }),
  createStack: (name: string) =>
    request<Stack>("/stacks", { method: "POST", body: JSON.stringify({ name }) }),
  deleteStack: (id: number) => request<{ ok: true }>(`/stacks/${id}`, { method: "DELETE" }),
  // ---- Ideas (ADR-0003) ----
  ideas: () => request<IdeasState>("/ideas"),
  createIdea: (input: {
    title: string
    body?: string
    problem?: string
    audience?: string
    solution?: string
    tags?: Array<string>
    status?: string
  }) => request<Idea>("/ideas", { method: "POST", body: JSON.stringify(input) }),
  updateIdea: (
    id: number,
    input: {
      title?: string
      body?: string
      problem?: string
      audience?: string
      solution?: string
      tags?: Array<string>
      status?: string
    },
  ) => request<Idea>(`/ideas/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  setIdeaStatus: (id: number, status: string, killReason?: string) =>
    request<Idea>(`/ideas/${id}/status`, { method: "POST", body: JSON.stringify({ status, kill_reason: killReason ?? "" }) }),
  graduateIdea: (id: number) => request<{ ok: true }>(`/ideas/${id}/graduate`, { method: "POST" }),
  archiveIdea: (id: number) => request<Idea>(`/ideas/${id}/archive`, { method: "POST" }),
  unarchiveIdea: (id: number) => request<Idea>(`/ideas/${id}/unarchive`, { method: "POST" }),
  ideaArtifacts: (id: number) => request<{ artifacts: Array<Artifact> }>(`/ideas/${id}/artifacts`),
  createTextArtifact: (
    id: number,
    input: { title?: string; body: string; source?: string },
  ) => request<Artifact>(`/ideas/${id}/artifacts`, { method: "POST", body: JSON.stringify(input) }),
  uploadArtifact: (id: number, file: File, title?: string) => {
    const form = new FormData()
    form.set("file", file)
    if (title) {form.set("title", title)}
    return fetch(`/api/ideas/${id}/artifacts`, { method: "POST", body: form }).then(async (res) => {
      if (!res.ok) {
        const data: unknown = await res.json().catch(() => null)
        throw new ApiError(errorFrom(data) ?? `http_${res.status}`, res.status)
      }
      // Wire-trust boundary, same contract as request<T>: the route serializes an Artifact.
      const data: unknown = await res.json()
      return data as Artifact
    })
  },
  deleteArtifact: (ideaId: number, artifactId: number) =>
    request<{ ok: true }>(`/ideas/${ideaId}/artifacts/${artifactId}`, { method: "DELETE" }),
  artifactUrl: (ideaId: number, artifactId: number) => `/api/ideas/${ideaId}/artifacts/${artifactId}`,
}
