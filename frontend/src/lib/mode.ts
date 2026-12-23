import { useEffect, useState, useSyncExternalStore } from 'react'

export type Mode = 'light' | 'dark'

/** What a person picks: a mode, or System, which follows the computer. */
export type Theme = Mode | 'system'

/** Where a choice is kept. The script in index.html reads the same key, before the app starts. */
export const savedModeKey = 'accountable-mode'

const darkSetting = '(prefers-color-scheme: dark)'
const lessMotion = '(prefers-reduced-motion: reduce)'

/** A saved choice wins. Without one, the computer's setting does. */
export const modeToShow = (saved: Mode | null, computer: Mode): Mode => saved ?? computer

function readSaved(): Mode | null {
  try {
    const saved = localStorage.getItem(savedModeKey)
    return saved === 'light' || saved === 'dark' ? saved : null
  } catch {
    return null
  }
}

function writeSaved(choice: Mode | null) {
  try {
    if (choice) localStorage.setItem(savedModeKey, choice)
    else localStorage.removeItem(savedModeKey)
  } catch {
    // Storage is off, so the choice lasts only until the page is closed.
  }
}

function followComputer(onChange: () => void) {
  const setting = matchMedia(darkSetting)
  setting.addEventListener('change', onChange)
  return () => setting.removeEventListener('change', onChange)
}

// A browser that reports no setting answers "no" to dark, so light is the default.
const computerMode = (): Mode => (matchMedia(darkSetting).matches ? 'dark' : 'light')

// The mode last asked for. A fade puts its mode on the page a moment later, after a quick switch
// back may already have, so it puts on whatever was asked for last.
let wanted: Mode

/**
 * Puts a mode on the page. A switch crossfades the whole page as one picture, unless the browser
 * can't or the computer asks for less motion. Opening doesn't fade: the script in index.html has
 * already set the mode, or nothing has, as in unit tests.
 */
function show(mode: Mode) {
  wanted = mode
  const page = document.documentElement
  const apply = () => void (page.dataset.mode = wanted)
  const switching = page.dataset.mode !== undefined && page.dataset.mode !== mode
  const fade = switching && 'startViewTransition' in document && !matchMedia(lessMotion).matches
  if (fade) document.startViewTransition(apply)
  else apply()
}

/** The theme picked, the mode it shows, and how to pick another. System follows the computer. */
export function useTheme() {
  const computer = useSyncExternalStore(followComputer, computerMode)
  const [saved, setSaved] = useState(readSaved)
  const mode = modeToShow(saved, computer)

  useEffect(() => show(mode), [mode])

  const choose = (theme: Theme) => {
    const choice = theme === 'system' ? null : theme
    writeSaved(choice)
    setSaved(choice)
  }

  return { theme: saved ?? 'system', mode, choose }
}
