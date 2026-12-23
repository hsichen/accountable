import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { NOT_RESPONDING, isMissing } from '../lib/api'
import { Button } from './button'
import { AlertIcon } from './icons'
import styles from './messages.module.css'

/** Something went wrong. Read out as soon as it appears. */
export const Problem = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div role="alert" className={styles.problem}>
    <AlertIcon />
    <p>{children}</p>
    {action}
  </div>
)

/** Nothing here yet, or nothing found, with what to do about it. */
export const Notice = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className={styles.notice}>
    <p className={styles.title}>{title}</p>
    {children}
  </div>
)

/** Shown only if loading takes a moment, as it nearly never does. */
export const Loading = () => (
  <p role="status" className={styles.loading}>
    Loading
  </p>
)

type LoadedProps<T> = {
  query: UseQueryResult<T>
  /** For one record's page: what kind it is, and the table to go back to. */
  record?: { kind: string; table: string; path: string }
  children: (data: T) => ReactNode
}

/** Shows what was loaded, or why it couldn't be. */
export function Loaded<T>({ query, record, children }: LoadedProps<T>) {
  if (record && isMissing(query.error)) {
    return (
      <div className={styles.panel}>
        <Notice title={`This ${record.kind} no longer exists`}>
          <Link to={record.path} className={styles.link}>
            Go to {record.table}
          </Link>
        </Notice>
      </div>
    )
  }
  const tryAgain = (
    <Button kind="dark" onClick={() => query.refetch()} disabled={query.isFetching}>
      Try again
    </Button>
  )
  if (query.data === undefined) {
    if (query.isError) return <Problem action={tryAgain}>{NOT_RESPONDING}</Problem>
    return <Loading />
  }
  return (
    <>
      {query.isError && <Problem action={tryAgain}>{NOT_RESPONDING}</Problem>}
      {children(query.data)}
    </>
  )
}
