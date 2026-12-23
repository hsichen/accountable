import { type ReactNode, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AddedBy } from '../components/added-by'
import { Button } from '../components/button'
import { DeleteDialog, type DeleteWords } from '../components/delete-dialog'
import { CloseDate, StageLabel } from '../components/labels'
import { money } from '../lib/format'
import { type RecordKind, useDelete } from '../lib/queries'
import type { Authored, Contact, Deal } from '../lib/types'
import { linkStyles } from './links'
import styles from './record-page.module.css'

type HeadProps = {
  name: string
  /** Who added the record and who last changed it. */
  record: Authored
  about: ReactNode
  kind: RecordKind
  id: number
  words: DeleteWords
  onEdit: () => void
  children?: ReactNode
}

/** A record's name, with Edit and Delete. Deleting goes back to the record's table. */
export function RecordHead({ name, record, about, kind, id, words, onEdit, children }: HeadProps) {
  const [deleting, setDeleting] = useState(false)
  const remove = useDelete()
  const navigate = useNavigate()
  return (
    <header className={styles.head}>
      <div>
        <h1>{name}</h1>
        <p className="soft">{about}</p>
        <AddedBy record={record} />
      </div>
      <div className={styles.buttons}>
        {children}
        <Button onClick={onEdit}>Edit</Button>
        <Button onClick={() => setDeleting(true)}>Delete</Button>
      </div>
      {deleting && (
        <DeleteDialog
          words={words}
          onDelete={async () => {
            await remove(kind, id)
            // Replacing this page means Back doesn't return to a record that's gone.
            await navigate(`/${kind}`, { replace: true })
          }}
          onClose={() => setDeleting(false)}
        />
      )}
    </header>
  )
}

export const Columns = ({ children }: { children: ReactNode }) => (
  <div className={styles.columns}>{children}</div>
)
export const Side = ({ children }: { children: ReactNode }) => (
  <div className={styles.side}>{children}</div>
)

export const Panel = ({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) => (
  <section className={styles.panel} aria-label={title}>
    <div className={styles.panelHead}>
      <h2>{title}</h2>
      {action}
    </div>
    {children}
  </section>
)

/** Labels and values. Empty ones say so, so it's clear what could be filled in. */
export const Details = ({ rows }: { rows: [label: string, value: ReactNode][] }) => (
  <dl className={styles.details}>
    {rows.map(([label, value]) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd>{value ?? <span className="soft">Not set</span>}</dd>
      </div>
    ))}
  </dl>
)

export const DealList = ({
  deals,
  empty,
  showOrganization = false,
}: {
  deals: Deal[]
  empty: string
  showOrganization?: boolean
}) =>
  deals.length ? (
    <ul className={styles.list}>
      {inUsefulOrder(deals).map((deal) => (
        <li key={deal.id} className={styles.deal}>
          <Link to={`/deals/${deal.id}`} className={linkStyles.name}>
            {deal.name}
          </Link>
          <span className="num">{money(deal.value)}</span>
          <span className={styles.dealStage}>
            <StageLabel stage={deal.stage} />
            {showOrganization && deal.organization_name && (
              <span className="soft">{deal.organization_name}</span>
            )}
          </span>
          <span className="soft">
            <CloseDate deal={deal} brief />
          </span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="soft">{empty}</p>
  )

/** Open deals first, the soonest at the top, then closed ones, the latest at the top. */
function inUsefulOrder(deals: Deal[]) {
  const closed = (deal: Deal) => deal.stage === 'Won' || deal.stage === 'Lost'
  return [...deals].sort((a, b) =>
    closed(a) !== closed(b)
      ? Number(closed(a)) - Number(closed(b))
      : a.close_date.localeCompare(b.close_date) * (closed(a) ? -1 : 1),
  )
}

export const ContactList = ({ contacts }: { contacts: Contact[] }) =>
  contacts.length ? (
    <ul className={styles.list}>
      {contacts.map((contact) => (
        <li key={contact.id} className={styles.contact}>
          <Link to={`/contacts/${contact.id}`} className={linkStyles.name}>
            {contact.name}
          </Link>
          <span className="soft">{contact.status}</span>
          <span className="soft">{contact.job_title}</span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="soft">No contacts here yet.</p>
  )
