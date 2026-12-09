import type { CSSProperties, ReactElement } from "react"
import { UNSTACKED_HEX } from "../../shared/wire.ts"
import type { Note, Stack } from "../../shared/wire.ts"
import { renderMarkdown } from "../utils/markdown.ts"

/** One sticky: Variant C per notes-ui-mockups.html — Primary Stack tints the paper;
 *  the 7px left ribbon is the mockup's neutral dark strip, rgba(0,0,0,.16). */
export function StickyCard({
  note,
  stacks,
  faded,
  draggable,
  onOpen,
  onDropOn,
}: {
  note: Note
  stacks: Array<Stack>
  faded: boolean
  draggable: boolean
  onOpen: () => void
  onDropOn: (dragId: number) => void
}): ReactElement {
  const primary = stacks[0]
  return (
    <div
      draggable={draggable}
      onDragStart={(e) => e.dataTransfer.setData("text/note-id", String(note.id))}
      onDragOver={(e) => draggable && e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const dragId = Number(e.dataTransfer.getData("text/note-id"))
        if (Number.isInteger(dragId)) {onDropOn(dragId)}
      }}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpen()
        }
      }}
      role="button"
      tabIndex={0}
      style={{ "--paper": primary?.color ?? UNSTACKED_HEX, opacity: faded ? 0.55 : 1 } as CSSProperties}
      className={`paper sticky-card py-3 pl-[18px] pr-[13px] ${
        primary ? "" : "sticky-unstacked"
      } ${draggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
    >
      <h3 className="m-0 text-[13.5px] font-semibold leading-tight">{note.title || "Untitled"}</h3>
      <div
        className="md mt-[5px] max-h-44 overflow-hidden text-[12px] leading-[1.45] text-[#57534e] [&>*:last-child]:mb-0"
        dangerouslySetInnerHTML={{ __html: renderMarkdown(note.body) }}
      />
      {stacks.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {stacks.map((s) => (
            <span key={s.id} className="rounded-full bg-black/[0.08] px-[7px] py-px text-[10px] text-[#44403c]">
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
