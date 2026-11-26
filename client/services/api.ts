import type { BoardState, Note, Stack } from "../../shared/wire.ts"

/** The whole API surface; every response carries snake_case wire types. */

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const code = typeof data?.error === "string" ? data.error : `http_${res.status}`
    throw new ApiError(code, res.status)
  }
  return data as T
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
  createNote: (input: { title: string; body: string; stack_ids: number[] }) =>
    request<Note>("/notes", { method: "POST", body: JSON.stringify(input) }),
  updateNote: (
    id: number,
    input: { title?: string; body?: string; stack_ids?: number[] },
  ) => request<Note>(`/notes/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  archive: (id: number) => request<Note>(`/notes/${id}/archive`, { method: "POST" }),
  unarchive: (id: number) => request<Note>(`/notes/${id}/unarchive`, { method: "POST" }),
  reorder: (orderedIds: number[]) =>
    request<{ ok: true }>("/notes/order", { method: "POST", body: JSON.stringify({ ordered_ids: orderedIds }) }),
  createStack: (name: string) =>
    request<Stack>("/stacks", { method: "POST", body: JSON.stringify({ name }) }),
  deleteStack: (id: number) => request<{ ok: true }>(`/stacks/${id}`, { method: "DELETE" }),
}
