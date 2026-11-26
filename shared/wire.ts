/** The wire contract between the Hono API and the SPA. snake_case end to end (wts convention). */

export type Note = {
  id: number
  title: string
  body: string
  archived: boolean
  order: number
  created_at: string
  updated_at: string
  /** Stack ids in join order; index 0 is the Primary Stack (color source). */
  stack_ids: number[]
}

export type Stack = {
  id: number
  name: string
  color: string
}

export type BoardState = {
  notes: Note[]
  stacks: Stack[]
}

/** Sticky palette; server assigns round-robin at Stack creation, stored in stacks.color. */
export const PALETTE = [
  { name: "yellow", hex: "#fdf6b2" },
  { name: "pink", hex: "#fbd5e0" },
  { name: "green", hex: "#d9f2c4" },
  { name: "blue", hex: "#cdeafd" },
  { name: "orange", hex: "#ffe3c4" },
  { name: "purple", hex: "#e5dcff" },
] as const

/** Unstacked paper: neutral fill + dashed border. */
export const UNSTACKED_HEX = "#f5f5f4"

export function hexAt(index: number): string {
  return (PALETTE[index % PALETTE.length] ?? PALETTE[0]).hex
}

/** Darken a hex color by `amount` (0..1) toward black — the ribbon tone. */
export function darken(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (v: number) => Math.round(v * (1 - amount))
  const r = mix((n >> 16) & 0xff)
  const g = mix((n >> 8) & 0xff)
  const b = mix(n & 0xff)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`
}
