import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useEffect } from 'react'
import { NOT_RESPONDING } from '../lib/api'
import { useMode } from '../lib/mode'
import { useSession } from '../lib/session'
import { SignInPage } from '../pages/sign-in'
import { Button } from './button'
import { Loading, Problem } from './messages'
import styles from './signed-in.module.css'

/** The menu bar's toggle keeps the mode in step with the computer. Without it, this does. */
function FollowMode() {
  useMode()
  return null
}

/**
 * Shows the sign-in screen until someone has signed in, then the page at this address, so a
 * shared link opens once its reader signs in.
 */
export function SignedIn({ children }: { children: ReactNode }) {
  const { view, tryAgain } = useSession()
  const client = useQueryClient()
  const signedOut = view.status === 'signed-out'

  useEffect(() => {
    // Nothing the last person loaded stays in this browser for the next one to see.
    if (signedOut) client.clear()
  }, [signedOut, client])

  if (view.status === 'signed-in') return children
  if (view.status === 'signed-out') {
    return (
      <>
        <FollowMode />
        <SignInPage local={view.local} />
      </>
    )
  }
  return (
    <main className={styles.waiting}>
      <FollowMode />
      {view.status === 'loading' ? (
        <Loading />
      ) : (
        <Problem
          action={
            <Button kind="dark" onClick={() => void tryAgain()}>
              Try again
            </Button>
          }
        >
          {NOT_RESPONDING}
        </Problem>
      )}
    </main>
  )
}
