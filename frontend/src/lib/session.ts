/**
 * Who is signed in. The API says how to sign in: with Supabase, by email and password, or on this
 * computer as the stand-in Local user. Either way the session holds a token, which api.ts sends
 * with every request, and the person the token belongs to.
 */
import { AuthClient, type GoTrueClient, isAuthApiError } from '@supabase/auth-js'
import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useSyncExternalStore,
} from 'react'
import { ApiError, api, connectSession } from './api'
import type { Person } from './types'

export type SessionView =
  | { status: 'loading' }
  | { status: 'unreachable' }
  | { status: 'signed-out'; local: boolean }
  | { status: 'signed-in'; local: boolean; person: Person }

type Config =
  { sign_in: 'local' } | { sign_in: 'supabase'; supabase_url: string; publishable_key: string }

export const WRONG_PASSWORD =
  "That email and password don't match. Ask whoever runs Accountable to reset your password if you've forgotten it."
export const SIGN_IN_UNREACHABLE =
  "Accountable can't reach its sign-in service. Check your internet connection, then try again."

/** Where the local token is kept, so a reload stays signed in. */
export const localTokenKey = 'accountable-local-token'

/** The part of Supabase's client the session uses. Tests stand in for it. */
export type Auth = Pick<GoTrueClient, 'getSession' | 'signInWithPassword' | 'signOut'> & {
  onAuthStateChange: (
    callback: (event: string, session: { access_token: string } | null) => void,
  ) => unknown
}

export const supabaseAuth = (url: string, publishableKey: string): Auth =>
  new AuthClient({
    url: `${url}/auth/v1`,
    headers: { apikey: publishableKey },
    // Kept in this browser until signing out, and renewed before it runs out.
    storageKey: 'accountable-auth',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  })

function stored(action: () => string | null | void) {
  try {
    return action() ?? null
  } catch {
    // Storage is off, so the sign-in lasts only until the page is closed.
    return null
  }
}

export class Session {
  private current: SessionView = { status: 'loading' }
  private readonly listeners = new Set<() => void>()
  private token: string | null = null
  private auth: Auth | null = null
  private local = true

  constructor(private readonly makeAuth = supabaseAuth) {}

  /** A session already signed in, without asking the API. For tests. */
  static signedInAs(person: Person, token = 'test-token') {
    const session = new Session()
    session.token = token
    session.current = { status: 'signed-in', local: true, person }
    return session
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  readonly view = () => this.current

  readonly currentToken = () => this.token

  private show(view: SessionView) {
    this.current = view
    for (const listener of this.listeners) listener()
  }

  private starting: Promise<void> | null = null

  /**
   * Asks the API how to sign in, then picks up a sign-in this browser already has. Called again
   * while it's under way, as React's strict mode does, it waits for the first call.
   */
  start() {
    this.starting ??= this.begin().finally(() => {
      this.starting = null
    })
    return this.starting
  }

  private async begin() {
    this.show({ status: 'loading' })
    let config: Config
    try {
      config = await api.get<Config>('config')
    } catch {
      return this.show({ status: 'unreachable' })
    }
    this.local = config.sign_in === 'local'
    if (config.sign_in === 'local') {
      this.token = stored(() => localStorage.getItem(localTokenKey))
    } else {
      this.auth ??= this.listenTo(this.makeAuth(config.supabase_url, config.publishable_key))
      this.token = (await this.auth.getSession()).data.session?.access_token ?? null
    }
    await this.welcome()
  }

  /** Supabase renews the token before it runs out, and says when it ends. */
  private listenTo(auth: Auth) {
    auth.onAuthStateChange((_, session) => {
      this.token = session?.access_token ?? null
      if (!session && this.current.status === 'signed-in') this.signedOut()
    })
    return auth
  }

  /** Finds out whose the token is. One the API refuses has already signed out, by ended(). */
  private async welcome() {
    if (!this.token) return this.signedOut()
    try {
      const person = await api.get<Person>('me')
      this.show({ status: 'signed-in', local: this.local, person })
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) this.show({ status: 'unreachable' })
    }
  }

  /** Signs in with Supabase. Gives the message to show when it doesn't work. */
  async signIn(email: string, password: string): Promise<string | null> {
    if (!this.auth) return SIGN_IN_UNREACHABLE
    let answer
    try {
      answer = await this.auth.signInWithPassword({ email, password })
    } catch {
      // Supabase's client nearly always gives its failures as an error, but not always.
      return SIGN_IN_UNREACHABLE
    }
    const { data, error } = answer
    if (error)
      return isAuthApiError(error) && error.status === 400 ? WRONG_PASSWORD : SIGN_IN_UNREACHABLE
    this.token = data.session?.access_token ?? null
    await this.welcome()
    return null
  }

  async signInLocally(): Promise<string | null> {
    try {
      const { token } = await api.post<{ token: string }>('local-sign-in', undefined)
      stored(() => localStorage.setItem(localTokenKey, token))
      this.token = token
    } catch (error) {
      return error instanceof Error ? error.message : SIGN_IN_UNREACHABLE
    }
    await this.welcome()
    return null
  }

  async signOut() {
    await this.forget()
    this.signedOut()
  }

  /** The API refused the token: it ran out, or the person was removed. */
  readonly ended = () => {
    void this.forget()
    this.signedOut()
  }

  private async forget() {
    this.token = null
    stored(() => localStorage.removeItem(localTokenKey))
    try {
      // Only this browser's sign-in. Others the person has stay signed in.
      await this.auth?.signOut({ scope: 'local' })
    } catch {
      // Offline: the stored session is cleared anyway.
    }
  }

  private signedOut() {
    if (this.current.status !== 'signed-out') this.show({ status: 'signed-out', local: this.local })
  }
}

const SessionContext = createContext<Session | null>(null)

/** Makes the session the one the app's screens and its API calls use. */
export function SessionProvider({ session, children }: { session: Session; children: ReactNode }) {
  connectSession(session)
  return createElement(SessionContext.Provider, { value: session }, children)
}

export function useSession() {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession needs a SessionProvider')
  const view = useSyncExternalStore(session.subscribe, session.view)
  return {
    view,
    tryAgain: session.start.bind(session),
    signIn: session.signIn.bind(session),
    signInLocally: session.signInLocally.bind(session),
    signOut: session.signOut.bind(session),
  }
}
