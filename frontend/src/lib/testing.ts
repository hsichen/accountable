import { AuthApiError } from '@supabase/auth-js'
import { vi } from 'vitest'
import type { Auth } from './session'
import type { Authored, Deal } from './types'

/** Who added a test record: Dana, on Dec 1, and nobody has changed it since. */
export const addedByDana: Authored = {
  created_by_name: 'Dana Reyes',
  created_at: '2026-12-01T09:00',
  updated_by_name: null,
  updated_at: null,
}

/** A deal for tests, with only the fields a test cares about. */
export function makeDeal(fields: Partial<Deal> = {}): Deal {
  return {
    id: 1,
    name: 'Lighting controls',
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    stage: 'New',
    value: 100,
    probability: 10,
    close_date: '2027-01-08',
    position: 0,
    activity_count: 0,
    ...addedByDana,
    ...fields,
  }
}

/** What /api/config says when the Supabase settings are there. */
export const supabaseConfig = {
  sign_in: 'supabase',
  supabase_url: 'https://example.supabase.co',
  publishable_key: 'sb_publishable_example',
}

/** Stands in for Supabase's client, holding the session it would keep in the browser. */
export function standInAuth({ kept = null as string | null } = {}) {
  let changed: (event: string, session: { access_token: string } | null) => void = () => {}
  const session = (token: string | null) => (token ? { access_token: token } : null)
  const auth = {
    getSession: vi.fn(async () => ({ data: { session: session(kept) }, error: null })),
    signInWithPassword: vi.fn(async ({ password }: { email: string; password: string }) =>
      password === 'right'
        ? { data: { session: session('supabase-token') }, error: null }
        : { data: { session: null }, error: new AuthApiError('Invalid login', 400, undefined) },
    ),
    signOut: vi.fn(async () => ({ error: null })),
    onAuthStateChange: (callback: typeof changed) => {
      changed = callback
    },
  }
  return {
    auth,
    end: () => changed('SIGNED_OUT', null),
    makeAuth: vi.fn(() => auth as unknown as Auth),
  }
}
