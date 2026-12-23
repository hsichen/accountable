import { shortDate } from '../lib/dates'
import { addedBy } from '../lib/people'
import type { Authored } from '../lib/types'
import styles from './added-by.module.css'

const day = (at: string) => shortDate(at.slice(0, 10))

/** "Added by Dana Reyes, Dec 18", and "Last changed by Sam Ortiz, Dec 20" once someone has. */
export const AddedBy = ({ record }: { record: Authored }) => (
  <p className={`soft ${styles.added}`}>
    <span>
      Added by {addedBy(record.created_by_name)}, {day(record.created_at)}
    </span>
    {record.updated_at && (
      <span>
        Last changed by {addedBy(record.updated_by_name)}, {day(record.updated_at)}
      </span>
    )}
  </p>
)
