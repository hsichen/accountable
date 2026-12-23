import { Link } from 'react-router'
import { moment } from '../../lib/dates'
import { addedBy } from '../../lib/people'
import { stageColors } from '../../lib/stages'
import type { TimelineEntry } from '../../lib/types'
import { aboutPath, aboutText } from './about'
import styles from './dashboard.module.css'

export const RecentActivity = ({ entries }: { entries: TimelineEntry[] }) => (
  <section className={styles.panel} aria-label="Recent activity">
    <h2>Recent activity</h2>
    {entries.length === 0 && (
      <p className="soft">Calls, emails, notes and stage changes go here.</p>
    )}
    <ul>
      {entries.map((entry) => (
        <li key={`${entry.kind}-${entry.id}`} className={styles.entry}>
          <Link to={aboutPath(entry.about)} className={styles.item}>
            {entry.kind === 'stage' ? (
              <>
                <strong>
                  <span className={styles.swatch} style={stageColors(entry.to_stage)} />
                  Moved from {entry.from_stage} to {entry.to_stage}
                </strong>
                <span className="soft">{aboutText(entry.about)}</span>
              </>
            ) : (
              <>
                <strong>{entry.description}</strong>
                <span className="soft">
                  {entry.type} {entry.about.kind === 'contact' ? 'with' : 'about'}{' '}
                  {aboutText(entry.about)}, added by {addedBy(entry.created_by_name)}
                </span>
              </>
            )}
          </Link>
          <span className={`soft ${styles.when}`}>{moment(entry.at)}</span>
        </li>
      ))}
    </ul>
  </section>
)
