import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/button'
import { DueLabel } from '../../components/labels'
import { Problem } from '../../components/messages'
import { api } from '../../lib/api'
import { useRefresh } from '../../lib/queries'
import type { FollowUp } from '../../lib/types'
import { aboutPath, aboutText } from './about'
import styles from './dashboard.module.css'

const FIRST = 7

/**
 * The server lists only follow-ups that aren't done. One ticked here stays where it was,
 * crossed out, until the page is left, so a mistake can be unticked.
 */
export function withTicked(listed: FollowUp[], ticked: FollowUp[]): FollowUp[] {
  const gone = ticked.filter(
    (one) => !listed.some(({ activity_id }) => activity_id === one.activity_id),
  )
  // The server's order: by day, and then by which was logged first.
  return [...listed, ...gone].sort(
    (a, b) => a.due.localeCompare(b.due) || a.activity_id - b.activity_id,
  )
}

export function FollowUps({ listed }: { listed: FollowUp[] }) {
  const refresh = useRefresh()
  const [touched, setTouched] = useState<Map<number, { followUp: FollowUp; done: boolean }>>(
    new Map(),
  )
  const [showAll, setShowAll] = useState(false)

  const mark = (followUp: FollowUp, done: boolean) =>
    setTouched((before) => new Map(before).set(followUp.activity_id, { followUp, done }))

  const { mutate, error } = useMutation({
    // One at a time, so ticking and unticking quickly ends up as shown.
    scope: { id: 'follow-ups' },
    mutationFn: ({ followUp, done }: { followUp: FollowUp; done: boolean }) =>
      api.patch(`activities/${followUp.activity_id}`, { done }),
    onMutate: ({ followUp, done }) => mark(followUp, done),
    onSuccess: () => void refresh(),
    onError: (_, { followUp, done }) => mark(followUp, !done),
  })

  const all = withTicked(
    listed,
    [...touched.values()].map(({ followUp }) => followUp),
  )
  return (
    <section className={styles.panel} aria-label="Follow-ups">
      <h2>Follow-ups</h2>
      {error && <Problem>{error.message}</Problem>}
      {all.length === 0 && (
        <p className="soft">
          Nothing to follow up. When you log a call, email or note, add a follow-up date and it goes
          here.
        </p>
      )}
      <ul>
        {(showAll ? all : all.slice(0, FIRST)).map((followUp) => {
          const { activity_id, text, due, about } = followUp
          const done = touched.get(activity_id)?.done ?? false
          return (
            <li key={activity_id} className={`${styles.followUp} ${done ? styles.done : ''}`}>
              <input
                type="checkbox"
                aria-label={`Done: ${text}`}
                checked={done}
                onChange={(event) => mutate({ followUp, done: event.target.checked })}
              />
              <Link to={aboutPath(about)} className={styles.item}>
                <strong>{text}</strong>
                <span className="soft">{aboutText(about)}</span>
              </Link>
              <DueLabel day={due} done={done} />
            </li>
          )
        })}
      </ul>
      {all.length > FIRST && (
        <Button
          className={styles.more}
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? `Show the first ${FIRST}` : `Show all ${all.length}`}
        </Button>
      )}
    </section>
  )
}
