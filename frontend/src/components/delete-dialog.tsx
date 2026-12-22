import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../lib/api'
import { count } from '../lib/format'
import type { Activity, Contact, Deal, Organization } from '../lib/types'
import { Button } from './button'
import { Dialog, DialogButtons } from './dialog'
import { Problem } from './messages'

type Described = {
  organization: Pick<Organization, 'name' | 'contact_count' | 'deal_count'>
  contact: Pick<Contact, 'name' | 'activity_count' | 'deal_count'>
  deal: Pick<Deal, 'name' | 'activity_count'>
  activity: Pick<Activity, 'type'>
}

export type DeleteWords = { question: string; consequence: string; button: string }

const deleted = (whose: string, activities: number) =>
  activities ? `${whose} ${count(activities, 'activity', 'activities')} will be deleted.` : ''

const consequences: {
  [Kind in Exclude<keyof Described, 'activity'>]: (record: Described[Kind]) => string[]
} = {
  organization({ contact_count, deal_count }) {
    const kept = [
      contact_count && count(contact_count, 'contact'),
      deal_count && count(deal_count, 'deal'),
    ]
    const words = kept.filter(Boolean).join(' and ')
    return [words && `Its ${words} will be kept, with no organization.`]
  },
  contact: ({ activity_count, deal_count }) => [
    deleted('Their', activity_count),
    deal_count ? `Their ${count(deal_count, 'deal')} will be kept, with no main contact.` : '',
  ],
  deal: ({ activity_count }) => [deleted('Its', activity_count)],
}

/** Says what will happen, leaving out what doesn't apply. */
export function deleteWords<Kind extends keyof Described>(
  kind: Kind,
  record: Described[Kind],
): DeleteWords {
  if (kind === 'activity') {
    const type = (record as Described['activity']).type.toLowerCase()
    return { question: `Delete this ${type}?`, consequence: '', button: `Delete ${type}` }
  }
  const { name } = record as { name: string }
  const parts = consequences[kind as 'deal'](record as Described['deal'])
  return {
    question: `Delete ${name}?`,
    consequence: parts.filter(Boolean).join(' '),
    button: `Delete ${kind}`,
  }
}

/** The same button for the next record in the list, or for the one before when there's none after it. */
function sameButtonNearby(button: Element | null) {
  const row = button?.closest('tr, li')
  if (!row) return undefined
  const buttons = (of: Element) => [...of.querySelectorAll('button')]
  const place = buttons(row).indexOf(button as HTMLButtonElement)
  // A timeline has entries with no buttons, too.
  const rows = [...row.parentElement!.children].filter((other) => buttons(other).length)
  const near = rows[rows.indexOf(row) + 1] ?? rows[rows.indexOf(row) - 1]
  return near && buttons(near)[place]
}

type DeleteDialogProps = {
  words: DeleteWords
  onDelete: () => Promise<unknown>
  onClose: () => void
}

export function DeleteDialog({ words, onDelete, onClose }: DeleteDialogProps) {
  const [problem, setProblem] = useState<string | null>(null)
  const busy = useRef(false)
  // The button that opened this goes away with its record, and the focus would go back to the top of the page.
  const [opener] = useState(() => document.activeElement)
  const next = useRef<HTMLElement>(undefined)
  useEffect(
    () => () => {
      const button = next.current
      // The page behind can't take the focus until the dialog has let go of it.
      if (button) requestAnimationFrame(() => button.focus())
    },
    [],
  )

  async function remove() {
    if (busy.current) return
    busy.current = true
    setProblem(null)
    const nearby = sameButtonNearby(opener)
    try {
      await onDelete()
      next.current = nearby
      onClose()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setProblem(error.message)
    } finally {
      busy.current = false
    }
  }

  return (
    <Dialog title={words.question} asks onClose={onClose}>
      {words.consequence && <p style={{ margin: '10px 0' }}>{words.consequence}</p>}
      {problem && <Problem>{problem}</Problem>}
      <DialogButtons>
        {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a dialog moves focus into itself when it opens */}
        <Button autoFocus onClick={onClose}>
          Cancel
        </Button>
        <Button kind="dark" onClick={remove}>
          {words.button}
        </Button>
      </DialogButtons>
    </Dialog>
  )
}
