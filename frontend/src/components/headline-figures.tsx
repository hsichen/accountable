import { money } from '../lib/format'
import styles from './headline-figures.module.css'

/** Open pipeline and expected revenue, as they look at the top of the board and the dashboard. */
export const HeadlineFigures = ({ pipeline, expected }: { pipeline: number; expected: number }) => (
  <dl className={styles.figures}>
    <div>
      <dt>Open pipeline</dt>
      <dd className="num">{money(pipeline)}</dd>
    </div>
    <div>
      <dt>Expected revenue</dt>
      <dd className="num">{money(expected)}</dd>
    </div>
  </dl>
)
