import { useEffect } from "react"
import type { RefObject } from "react"

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Narrows activeElement to something focusable without instanceof (repo lint forbids it). */
function isFocusable(el: Element | null): el is HTMLElement {
  return el !== null && el.nodeType === Node.ELEMENT_NODE && "focus" in el
}

/** Keep Tab cycling inside a modal and hand focus back to whoever opened it on close. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const prev = document.activeElement
    const opener = isFocusable(prev) ? prev : null
    const node = ref.current
    if (!node) {return}
    function onKeydown(e: KeyboardEvent) {
      if (e.key !== "Tab" || !node) {return}
      const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0)
      const first = items.at(0)
      const last = items.at(-1)
      if (!first || !last) {return}
      const active = document.activeElement
      if (e.shiftKey && (active === first || !node.contains(active))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    node.addEventListener("keydown", onKeydown)
    return () => {
      node.removeEventListener("keydown", onKeydown)
      opener?.focus()
    }
  }, [ref])
}