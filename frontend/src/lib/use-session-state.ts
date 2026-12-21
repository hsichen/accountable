import { useEffect, useState } from 'react'

/** State that's remembered until the browser tab is closed. */
export function useSessionState<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => {
    const saved = sessionStorage.getItem(key)
    return saved ? JSON.parse(saved) : initial
  })
  useEffect(() => sessionStorage.setItem(key, JSON.stringify(state)), [key, state])
  return [state, setState] as const
}
