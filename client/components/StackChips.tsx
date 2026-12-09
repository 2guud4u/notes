import type { ReactElement } from "react"
import { darken } from "../../shared/wire.ts"
import type { Stack } from "../../shared/wire.ts"

/** Filter chips: click = show ONLY this stack (multi-select = AND). Stacks with no notes on the current tab are hidden. */
export function StackChips({
  stacks,
  selected,
  onToggle,
  onClear,
}: {
  stacks: Array<Stack>
  selected: Array<number>
  onToggle: (id: number) => void
  onClear: () => void
}): ReactElement | null {
  if (stacks.length === 0) {return null}
  return (
    <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1.5 px-4 pb-3">
      {stacks.map((s) => {
        const active = selected.includes(s.id)
        return (
          <button type="button"
            key={s.id}
            onClick={() => onToggle(s.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
              active
                ? "border-[var(--foreground)] font-semibold"
                : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
            }`}
          >
            <span className="size-2 rounded-full" style={{ background: darken(s.color, 0.25) }} />
            {s.name}
          </button>
        )
      })}
      {selected.length > 0 && (
        <button type="button" onClick={onClear} className="text-xs text-[var(--muted)] underline decoration-dotted">
          clear
        </button>
      )}
    </div>
  )
}
