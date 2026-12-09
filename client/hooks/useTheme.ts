import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';

/** Dark by default — the user picked the dark board. */
export function useTheme(): { dark: boolean; toggle: () => void } {
  const [dark, setDark] = useState(() => localStorage.getItem("notes.theme") !== "light")
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])
  return {
    dark,
    toggle: () =>
      setDark((d) => {
        localStorage.setItem("notes.theme", d ? "light" : "dark")
        return !d
      }),
  }
}
