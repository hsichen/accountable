import { useDroppable } from '@dnd-kit/core'
import { IconButton } from '../../components/button'
import { PlusIcon } from '../../components/icons'
import { columnFigures } from '../../lib/figures'
import { money } from '../../lib/format'
import { type Stage, isOpenStage, stageColors } from '../../lib/stages'
import type { Deal } from '../../lib/types'
import { useDealForms } from '../../records/deal-forms'
import { Card } from './card'
import type { Place } from './dragging'
import styles from './pipeline.module.css'

type ColumnProps = {
  stage: Stage
  deals: Deal[]
  /** Where the dragged card will land, on this board. */
  landing: Place | null
  /** The deal waiting for a new close date. */
  waiting: number | undefined
}

export function Column({ stage, deals, landing, waiting }: ColumnProps) {
  const { addDeal } = useDealForms()
  const { setNodeRef } = useDroppable({ id: stage })
  const figures = columnFigures(deals)
  const total = money(figures.total)
  return (
    <section aria-label={stage} data-stage={stage} className={styles.column}>
      <div className={styles.sticky}>
        <header className={styles.heading} style={stageColors(stage)}>
          <div className={styles.title}>
            <h2>
              {stage} <span className="num">{figures.deals}</span>
            </h2>
            <IconButton
              label={`Add deal in ${stage}`}
              icon={<PlusIcon />}
              className={styles.add}
              onClick={() => addDeal({ stage })}
            />
          </div>
          <p
            className={`num ${styles.total}`}
            style={{ '--letters': total.length } as React.CSSProperties}
          >
            {total}
          </p>
          <p className={styles.expected}>
            {isOpenStage(stage) ? (
              <>
                <span className="num">{money(figures.expected)}</span> expected
              </>
            ) : (
              'Last 90 days'
            )}
          </p>
        </header>
      </div>
      <ol
        ref={setNodeRef}
        className={`${styles.cards} ${landing === stage ? styles.markedEnd : ''}`}
      >
        {deals.map((deal) => (
          <Card
            key={deal.id}
            deal={deal}
            marked={landing === deal.id}
            waiting={waiting === deal.id}
          />
        ))}
      </ol>
    </section>
  )
}
