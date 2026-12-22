import { useDraggable, useDroppable } from '@dnd-kit/core'
import { Link } from 'react-router'
import { CloseDate } from '../../components/labels'
import { money, percent } from '../../lib/format'
import { isOpenStage } from '../../lib/stages'
import type { Deal } from '../../lib/types'
import styles from './pipeline.module.css'

type FaceProps = {
  deal: Deal
  /** It's being reopened, and its new close date hasn't been chosen yet. */
  waiting?: boolean
}

const Face = ({ deal, waiting = false }: FaceProps) => (
  <>
    <strong className={styles.name}>{deal.name}</strong>
    {deal.organization_name && (
      <span className={styles.organization}>{deal.organization_name}</span>
    )}
    <span className={styles.foot}>
      <span className={`num ${styles.value}`}>{money(deal.value)}</span>
      {isOpenStage(deal.stage) && <span className="num soft">{percent(deal.probability)}</span>}
      {!waiting && (
        <span className="soft">
          <CloseDate deal={deal} brief />
        </span>
      )}
    </span>
  </>
)

export function Card({ marked, ...face }: FaceProps & { marked: boolean }) {
  const { deal } = face
  const { setNodeRef: setDrop } = useDroppable({ id: deal.id })
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: deal.id,
    attributes: { role: 'link', roleDescription: 'deal' },
  })
  return (
    <li ref={setDrop} className={`${styles.place} ${marked ? styles.marked : ''}`}>
      <Link
        ref={setNodeRef}
        to={`/deals/${deal.id}`}
        draggable={false}
        data-deal={deal.id}
        className={`${styles.card} ${isDragging ? styles.lifted : ''}`}
        {...attributes}
        {...listeners}
      >
        <Face {...face} />
      </Link>
    </li>
  )
}

/** The copy of a card that follows the pointer. */
export const DraggedCard = ({ deal }: { deal: Deal }) => (
  <div data-dragged className={`${styles.card} ${styles.dragged}`}>
    <Face deal={deal} />
  </div>
)
