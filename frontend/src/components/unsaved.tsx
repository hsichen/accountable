import { type ReactNode, createContext, useContext, useEffect, useId, useState } from 'react'
import { useBlocker } from 'react-router'
import { Button } from './button'
import { Dialog, DialogButtons } from './dialog'

type Report = (id: string, unsaved: boolean) => void

const UnsavedContext = createContext<Report>(() => {})

/** Tells the app that something typed would be lost by leaving. */
export function useUnsaved(unsaved: boolean) {
  const report = useContext(UnsavedContext)
  const id = useId()
  useEffect(() => {
    report(id, unsaved)
    return () => report(id, false)
  }, [report, id, unsaved])
}

export const AskBeforeLosing = ({
  leave,
  onLeave,
  onStay,
}: {
  leave: string
  onLeave: () => void
  onStay: () => void
}) => (
  <Dialog title="Leave without saving?" asks onClose={onStay}>
    <p style={{ marginTop: 10 }}>What you've typed will be lost.</p>
    <DialogButtons>
      {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a dialog moves focus into itself when it opens */}
      <Button autoFocus onClick={onStay}>
        Keep editing
      </Button>
      <Button kind="dark" onClick={onLeave}>
        {leave}
      </Button>
    </DialogButtons>
  </Dialog>
)

/**
 * Asks before a link, the Back button or closing the tab loses something typed. The router
 * allows one blocker at a time, so every form reports here instead of having its own.
 */
export function UnsavedGuard({ children }: { children: ReactNode }) {
  const [forms, setForms] = useState<ReadonlySet<string>>(new Set())
  const [report] = useState<Report>(() => (id: string, unsaved: boolean) => {
    setForms((before) => {
      if (before.has(id) === unsaved) return before
      const after = new Set(before)
      if (unsaved) after.add(id)
      else after.delete(id)
      return after
    })
  })
  const unsaved = forms.size > 0
  // Only deleting a record replaces its page, and then there's nothing left to stay for.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation, historyAction }) =>
      unsaved && historyAction !== 'REPLACE' && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!unsaved) return
    const ask = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [unsaved])

  return (
    <UnsavedContext value={report}>
      {children}
      {blocker.state === 'blocked' && (
        <AskBeforeLosing
          leave="Leave"
          onLeave={() => blocker.proceed()}
          onStay={() => blocker.reset()}
        />
      )}
    </UnsavedContext>
  )
}
