import {
  type FocusEvent,
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useLocation } from 'react-router'
import { Toast, ToastAction } from '../components/toast'
import { ApiError, api } from '../lib/api'
import { useRefresh } from '../lib/queries'
import type { Stage } from '../lib/stages'
import type { OpenedDeal } from '../lib/types'
import styles from './undo-move.module.css'

/** A stage change just saved, and how to undo it. The screen that made it knows how. */
export type Offer = { id: number; name: string; stage: Stage; undo: () => Promise<unknown> }

type UndoMove = {
  /** Shows "Moved … to …" with Undo, in place of any message already showing. */
  offer: (offer: Offer) => void
  /** Takes the message away, or only a message about the deal with this id. */
  dismiss: (id?: number) => void
}

const UndoMoveContext = createContext<UndoMove>({ offer() {}, dismiss() {} })

export const useUndoMove = () => useContext(UndoMoveContext)

const SHOWN_FOR = 10_000

/** Undoes a deal's newest stage change, then loads every screen again, done or refused. */
export function useSendUndo() {
  const refresh = useRefresh()
  return async (id: number) => {
    try {
      const undone = await api.post<OpenedDeal>(`deals/${id}/undo-move`, undefined)
      await refresh()
      return undone
    } catch (error) {
      void refresh()
      throw error
    }
  }
}

/** One message for every screen, so a move made anywhere can be undone straight away. */
export function UndoMoveProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [offered, setOffered] = useState<Offer | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  // The time stops while the pointer is over the message or the focus is in it.
  const [held, setHeld] = useState({ pointer: false, focus: false })
  // Where the focus was before it went into the message, to go back to after Undo.
  const cameFrom = useRef<HTMLElement | null>(null)

  const show = (next: Offer | null, why: string | null = null) => {
    setOffered(next)
    setProblem(why)
    setHeld({ pointer: false, focus: false })
  }

  // Leaving the screen takes the message away, as it does the news of an added deal.
  const [screen, setScreen] = useState(pathname)
  if (screen !== pathname) {
    setScreen(pathname)
    show(null)
  }

  useEffect(() => {
    if (!offered || held.pointer || held.focus) return
    const timer = setTimeout(() => show(null), SHOWN_FOR)
    return () => clearTimeout(timer)
  }, [offered, held])

  async function undo(offer: Offer) {
    const returnTo = cameFrom.current
    show(null)
    try {
      await offer.undo()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      show(null, whyNot(offer, error))
      return
    }
    // The screen may have put the focus somewhere better, such as on the card that went back.
    if (document.activeElement === document.body && returnTo?.isConnected) returnTo.focus()
  }

  const focusIn = (event: FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      cameFrom.current = event.relatedTarget as HTMLElement | null
    }
    setHeld((was) => ({ ...was, focus: true }))
  }
  const focusOut = (event: FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setHeld((was) => ({ ...was, focus: false }))
    }
  }

  return (
    <UndoMoveContext
      value={{
        offer: (next) => show(next),
        dismiss: (id) => {
          if (id === undefined || offered?.id === id) show(null)
        },
      }}
    >
      {children}
      {/* Live regions with no role, so they don't stand in the way of each screen's own. */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className={styles.place}
        onPointerEnter={() => setHeld((was) => ({ ...was, pointer: true }))}
        onPointerLeave={() => setHeld((was) => ({ ...was, pointer: false }))}
        onFocus={focusIn}
        onBlur={focusOut}
      >
        {offered && (
          <Toast onDismiss={() => show(null)}>
            <span>
              Moved {offered.name} to {offered.stage}
            </span>
            <ToastAction onClick={() => undo(offered)}>Undo</ToastAction>
          </Toast>
        )}
      </div>
      <div aria-live="assertive" aria-atomic="true" className={styles.place}>
        {problem && (
          <Toast onDismiss={() => show(null)}>
            <p>{problem}</p>
          </Toast>
        )}
      </div>
    </UndoMoveContext>
  )
}

function whyNot(offer: Offer, error: ApiError) {
  // A refusal says why in full. Anything else needs saying what didn't happen.
  if (error.status === 422) return `${error.message}.`
  return `Couldn't undo the move of ${offer.name}. ${error.message}.`
}
