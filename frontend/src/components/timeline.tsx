import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError, api } from '../lib/api'
import { fullMoment } from '../lib/dates'
import { useDelete, useRefresh } from '../lib/queries'
import { stageColors } from '../lib/stages'
import type { Activity, TimelineEntry } from '../lib/types'
import { ACTIVITY_ICONS, EditActivity, LogActivity } from '../records/activity-form'
import { IconButton } from './button'
import { DeleteDialog, deleteWords } from './delete-dialog'
import { DeleteIcon, EditIcon } from './icons'
import { DueLabel } from './labels'
import { Problem } from './messages'
import styles from './timeline.module.css'

type TimelineProps = {
  entries: TimelineEntry[]
  /** The contact or deal whose page this is. */
  about: { contact_id: number } | { deal_id: number }
}

export function Timeline({ entries, about }: TimelineProps) {
  const refresh = useRefresh()
  const remove = useDelete()
  const [editing, setEditing] = useState<Activity | null>(null)
  const [deleting, setDeleting] = useState<Activity | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  // Shows a tick at once, while it's being saved.
  const [ticking, setTicking] = useState<{ id: number; done: boolean } | null>(null)

  async function tick(activity: Activity, done: boolean) {
    setProblem(null)
    setTicking({ id: activity.id, done })
    try {
      await api.patch(`activities/${activity.id}`, { done })
      await refresh()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setProblem(error.message)
    } finally {
      setTicking(null)
    }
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
                        done={ticking?.id === entry.id ? ticking.done : entry.done}
                        onTick={(done) => tick(entry, done)}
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
      {entry.kind === 'activity' && `${entry.type}, `}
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
