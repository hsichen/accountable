import { type FormEvent, useState } from 'react'
import { Button } from '../components/button'
import { TextInput } from '../components/fields'
import { Problem } from '../components/messages'
import { useSession } from '../lib/session'
import styles from './sign-in.module.css'

type Problems = { email?: string; password?: string; form?: string }

function problemsWith(email: string, password: string): Problems {
  return {
    ...(!email.trim() && { email: 'Enter your email' }),
    ...(!password && { password: 'Enter your password' }),
  }
}

function WithSupabase() {
  const { signIn } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [problems, setProblems] = useState<Problems>({})
  const [waiting, setWaiting] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = problemsWith(email, password)
    setProblems(found)
    if (Object.keys(found).length || waiting) return
    setWaiting(true)
    const problem = await signIn(email.trim(), password)
    // Signed in, this screen is gone, so only a problem needs showing.
    if (problem) {
      setProblems({ form: problem })
      setWaiting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className={styles.form}>
      <TextInput
        label="Email"
        signIn="email"
        value={email}
        onChange={setEmail}
        error={problems.email}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- this form is the whole screen
        autoFocus
      />
      <TextInput
        label="Password"
        signIn="password"
        value={password}
        onChange={setPassword}
        error={problems.password}
      />
      {problems.form && <Problem>{problems.form}</Problem>}
      <Button kind="main" type="submit" disabled={waiting} className={styles.submit}>
        {waiting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  )
}

function OnThisComputer() {
  const { signInLocally } = useSession()
  const [problem, setProblem] = useState<string | null>(null)
  const [waiting, setWaiting] = useState(false)

  async function signIn() {
    setWaiting(true)
    const found = await signInLocally()
    if (found) {
      setProblem(found)
      setWaiting(false)
    }
  }

  return (
    <div className={styles.form}>
      <p className={styles.local}>Running on this computer, with no Supabase settings.</p>
      {problem && <Problem>{problem}</Problem>}
      <Button kind="main" onClick={signIn} disabled={waiting} className={styles.submit}>
        {waiting ? 'Signing in…' : 'Sign in as Local user'}
      </Button>
    </div>
  )
}

/** Shown in place of any page while nobody is signed in. Signing in opens that page. */
export function SignInPage({ local }: { local: boolean }) {
  return (
    <main className={styles.page}>
      <p className={styles.brand}>Accountable</p>
      <section className={styles.panel} aria-labelledby="sign-in-heading">
        <h1 id="sign-in-heading" className={styles.heading}>
          Sign in
        </h1>
        {local ? <OnThisComputer /> : <WithSupabase />}
      </section>
    </main>
  )
}
