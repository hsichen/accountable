import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../lib/api'
import { fullMoment } from '../lib/dates'
import { addedBy } from '../lib/people'
import { useDelete, useRefresh } from '../lib/queries'
import { stageColors } from '../lib/stages'
import type { Activity, OpenedDeal, TimelineEntry } from '../lib/types'
import { ACTIVITY_ICONS, EditActivity, LogActivity } from '../records/activity-form'
import { useSendUndo } from '../records/undo-move'
import { Button, IconButton } from './button'
import { DeleteDialog, deleteWords } from './delete-dialog'
import { DeleteIcon, EditIcon } from './icons'
import { DueLabel } from './labels'
import { Problem } from './messages'
import styles from './timeline.module.css'

type TimelineProps = {
  entries: TimelineEntry[]
  /** The contact or deal whose page this is. */
  about: { contact_id: number } | { deal_id: number }
  /** After an undo, whose Undo button has gone, so the page can put the focus somewhere. */
  onUndone?: (deal: OpenedDeal) => void
}

type Tick = { id: number; done: boolean; saved?: boolean }

export function Timeline({ entries, about, onUndone }: TimelineProps) {
  const refresh = useRefresh()
  const remove = useDelete()
  const sendUndo = useSendUndo()
  // A second press while the undo is being sent would only be refused.
  const undoing = useRef(false)
  const [editing, setEditing] = useState<Activity | null>(null)
  const [deleting, setDeleting] = useState<Activity | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  // Shows each tick at once, while it's being saved. The latest for an entry comes last.
  const [ticking, setTicking] = useState<Tick[]>([])
  // A saved tick stays until the entries change. The refreshed entries reach this component a
  // moment after the save ends, and until then the old ones would show the box unticked.
  const [entriesBefore, setEntriesBefore] = useState(entries)
  if (entries !== entriesBefore) {
    setEntriesBefore(entries)
    setTicking((ticks) => ticks.filter((each) => !each.saved))
  }
  const { mutate } = useMutation({
    // One at a time, so ticking and unticking quickly ends up as shown.
    scope: { id: 'ticks' },
    mutationFn: ({ id, done }: Tick) => api.patch(`activities/${id}`, { done }),
    onSuccess: async (_, tick) => {
      await refresh()
      setTicking((ticks) => ticks.map((each) => (each === tick ? { ...each, saved: true } : each)))
    },
    onError: (error, tick) => {
      setProblem(error.message)
      setTicking((ticks) => ticks.filter((each) => each !== tick))
    },
  })

  async function undo(dealId: number) {
    if (undoing.current) return
    undoing.current = true
    setProblem(null)
    try {
      // Sent first: `onUndone?.(await …)` wouldn't send it at all without an onUndone.
      const undone = await sendUndo(dealId)
      onUndone?.(undone)
    } catch (error) {
      setProblem((error as Error).message)
    } finally {
      undoing.current = false
    }
  }

  function tick(id: number, done: boolean) {
    const added = { id, done }
    setProblem(null)
    setTicking((ticks) => [...ticks, added])
    mutate(added)
  }

  return (
    <section className={styles.panel} aria-label="Timeline">
      <h2>Timeline</h2>
      <LogActivity about={about} />
      {problem && <Problem>{problem}</Problem>}
      {entries.length ? (
        <ol className={styles.entries}>
          {entries.map((entry) => (
            <li key={`${entry.kind}-${entry.id}`} className={styles.entry}>
              {entry.kind === 'stage' ? (
                <>
                  <span className={styles.moved} style={stageColors(entry.to_stage)} />
                  <div>
                    <p className={styles.what}>
                      Moved from {entry.from_stage} to {entry.to_stage}
                    </p>
                    <Meta entry={entry} about={about} />
                  </div>
                  {entry.can_undo && (
                    <div className={styles.actions}>
                      <Button
                        className={styles.undo}
                        aria-label={`Undo the move from ${entry.from_stage} to ${entry.to_stage}`}
                        onClick={() => undo(entry.about.id)}
                      >
                        Undo
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <TypeIcon type={entry.type} />
                  <div>
                    <p className={styles.what}>{entry.description}</p>
                    <Meta entry={entry} about={about} />
                    {entry.follow_up_date && (
                      <FollowUp
                        text={entry.next_step ?? 'Follow up'}
                        due={entry.follow_up_date}
                        done={ticking.findLast(({ id }) => id === entry.id)?.done ?? entry.done}
                        onTick={(done) => tick(entry.id, done)}
                      />
                    )}
                  </div>
                  <div className={styles.actions}>
                    <IconButton
                      label={`Edit ${entry.type.toLowerCase()}: ${entry.description}`}
                      title={`Edit ${entry.type.toLowerCase()}`}
                      icon={<EditIcon />}
                      onClick={() => setEditing(entry)}
                    />
                    <IconButton
                      label={`Delete ${entry.type.toLowerCase()}: ${entry.description}`}
                      title={`Delete ${entry.type.toLowerCase()}`}
                      icon={<DeleteIcon />}
                      onClick={() => setDeleting(entry)}
                    />
                  </div>
                </>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.empty}>Nothing has happened yet. Calls, emails and notes go here.</p>
      )}
      {editing && <EditActivity activity={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteDialog
          words={deleteWords('activity', deleting)}
          onDelete={() => remove('activities', deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  )
}

type FollowUpProps = { text: string; due: string; done: boolean; onTick: (done: boolean) => void }

const FollowUp = ({ text, due, done, onTick }: FollowUpProps) => (
  <label className={styles.followUp}>
    <input type="checkbox" checked={done} onChange={(event) => onTick(event.target.checked)} />
    <span className={done ? styles.done : ''}>{text}</span>
    <DueLabel day={due} done={done} />
  </label>
)

function TypeIcon({ type }: { type: Activity['type'] }) {
  const Icon = ACTIVITY_ICONS[type]
  return (
    <span className={styles.type}>
      <Icon />
    </span>
  )
}

function Meta({ entry, about }: { entry: TimelineEntry } & Pick<TimelineProps, 'about'>) {
  // On a contact's page, entries that belong to one of their deals say which.
  const deal = 'contact_id' in about && entry.about.kind === 'deal' ? entry.about : null
  return (
    <p className="soft">
      {entry.kind === 'activity' && `${entry.type} added by ${addedBy(entry.created_by_name)}, `}
      {fullMoment(entry.at)}
      {deal && (
        <>
          {' on '}
          <Link to={`/deals/${deal.id}`} className={styles.deal}>
            {deal.name}
          </Link>
        </>
      )}
    </p>
  )
}
