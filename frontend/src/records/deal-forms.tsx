import { type ReactNode, createContext, useContext, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Toast } from '../components/toast'
import type { Deal } from '../lib/types'
import { type DealDefaults, DealForm } from './deal-form'
import styles from './deal-forms.module.css'
import { useSendUndo, useUndoMove } from './undo-move'

type DealForms = {
  addDeal: (defaults?: DealDefaults) => void
  editDeal: (deal: Deal) => void
  /** The deal just saved on this screen, to bring into view. */
  savedDeal: Deal | null
}

const DealFormsContext = createContext<DealForms>({ addDeal() {}, editDeal() {}, savedDeal: null })

export const useDealForms = () => useContext(DealFormsContext)

/** One deal form for every screen, since the menu's Add deal button is on all of them. */
export function DealFormsProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [form, setForm] = useState<{ deal?: Deal; defaults?: DealDefaults } | null>(null)
  const [savedDeal, setSavedDeal] = useState<Deal | null>(null)
  const [added, setAdded] = useState<Deal | null>(null)
  const undoMessage = useUndoMove()
  const sendUndo = useSendUndo()

  // Leaving the screen closes the form, and what was saved there is no longer news.
  const [screen, setScreen] = useState(pathname)
  if (screen !== pathname) {
    setScreen(pathname)
    setForm(null)
    setSavedDeal(null)
    setAdded(null)
  }

  useEffect(() => {
    if (!added) return
    const timer = setTimeout(() => setAdded(null), 8_000)
    return () => clearTimeout(timer)
  }, [added])

  return (
    <DealFormsContext
      value={{
        addDeal: (defaults = {}) => setForm({ defaults }),
        editDeal: (deal) => setForm({ deal }),
        savedDeal,
      }}
    >
      {children}
      {form && (
        <DealForm
          {...form}
          onSaved={(deal) => {
            setSavedDeal(deal)
            // One message at a time, in the same place.
            if (!form.deal) {
              setAdded(deal)
              undoMessage.dismiss()
            } else if (deal.stage !== form.deal.stage) {
              setAdded(null)
              const undo = () => sendUndo(deal.id)
              undoMessage.offer({ id: deal.id, name: deal.name, stage: deal.stage, undo })
            } else {
              // The save stops an undo of the deal's last stage change, so its offer goes.
              undoMessage.dismiss(deal.id)
            }
          }}
          onClose={() => setForm(null)}
        />
      )}
      <div role="status" className={styles.place}>
        {added && (
          <Toast onDismiss={() => setAdded(null)}>
            <span>Added {added.name}</span>
            <Link to={`/deals/${added.id}`}>Open deal</Link>
          </Toast>
        )}
      </div>
    </DealFormsContext>
  )
}
