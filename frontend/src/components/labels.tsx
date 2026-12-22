import { currentDay, dueLabel, isPast, lateLabel, shortDate } from '../lib/dates'
import { isLate } from '../lib/figures'
import { type Stage, stageColors } from '../lib/stages'
import type { Deal } from '../lib/types'
import styles from './labels.module.css'

export const StageLabel = ({ stage }: { stage: Stage }) => (
  <span className={styles.stage} style={stageColors(stage)}>
    {stage}
  </span>
)

/** A deal's close date, and how late it is when it's late. */
export const CloseDate = ({
  deal,
  brief = false,
}: {
  deal: Pick<Deal, 'stage' | 'close_date'>
  brief?: boolean
}) => {
  const today = currentDay()
  const late = isLate(deal, today) && (
    <span className={styles.late}>{lateLabel(deal.close_date, today)}</span>
  )
  if (brief && late) return late
  return (
    <span className={styles.date}>
      {shortDate(deal.close_date, today)}
      {late}
    </span>
  )
}

/** When a follow-up is due: "4 days late", "Today" or "Jan 5". */
export const DueLabel = ({ day, done = false }: { day: string; done?: boolean }) => {
  const today = currentDay()
  if (done) return <span className={styles.date}>{shortDate(day, today)}</span>
  return (
    <span className={isPast(day, today) ? styles.late : styles.date}>{dueLabel(day, today)}</span>
  )
}
