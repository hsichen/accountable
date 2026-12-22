/**
 * Stands in for the computer's settings that the app asks the browser about, which jsdom lacks.
 * The computer starts in light mode with motion allowed, and a test can change either while the
 * app is open: `computer.set('(prefers-color-scheme: dark)', true)`.
 */
type Listener = (event: { matches: boolean }) => void

const settings = new Map<string, boolean>()
const listeners = new Map<string, Set<Listener>>()

const heard = (query: string) => {
  if (!listeners.has(query)) listeners.set(query, new Set())
  return listeners.get(query)!
}

export const computer = {
  set(query: string, matches: boolean) {
    settings.set(query, matches)
    for (const listener of heard(query)) listener({ matches })
  },
  reset() {
    settings.clear()
    listeners.clear()
  },
}

window.matchMedia = (query: string) =>
  ({
    media: query,
    get matches() {
      return settings.get(query) ?? false
    },
    onchange: null,
    addEventListener: (_: string, listener: Listener) => heard(query).add(listener),
    removeEventListener: (_: string, listener: Listener) => heard(query).delete(listener),
    addListener: (listener: Listener) => heard(query).add(listener),
    removeListener: (listener: Listener) => heard(query).delete(listener),
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList
