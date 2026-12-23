import { AuthRetryableFetchError } from '@supabase/auth-js'
import { beforeEach, expect, test, vi } from 'vitest'
import { LOCAL_USER, Reply, stubApi } from '../test-app'
import { api, connectSession } from './api'
import { SIGN_IN_UNREACHABLE, Session, WRONG_PASSWORD, localTokenKey } from './session'
import { standInAuth, supabaseConfig } from './testing'
import type { Person } from './types'

const DANA: Person = { id: 'dana-id', name: 'Dana Reyes', email: 'dana@example.com' }

/** The token each request to the API carried. */
const tokensSent = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([, init]) => (init?.headers as Record<string, string>).Authorization)

function connected(session: Session) {
  connectSession(session)
  return session
}

beforeEach(() => {
  connectSession({ currentToken: () => null, ended: () => {} })
})

test('on this computer, signing in keeps the token, so a reload stays signed in', async () => {
  stubApi({
    'GET config': { sign_in: 'local' },
    'POST local-sign-in': { token: 'local-token' },
    'GET me': LOCAL_USER,
  })
  const session = connected(new Session())
  await session.start()
  expect(session.view()).toEqual({ status: 'signed-out', local: true })

  expect(await session.signInLocally()).toBeNull()
  expect(session.view()).toEqual({ status: 'signed-in', local: true, person: LOCAL_USER })
  expect(localStorage.getItem(localTokenKey)).toBe('local-token')

  const reloaded = connected(new Session())
  await reloaded.start()
  expect(reloaded.view()).toEqual({ status: 'signed-in', local: true, person: LOCAL_USER })
  expect(tokensSent().at(-1)).toBe('Bearer local-token')
})

test('with Supabase, the right password signs in and the token goes with every request', async () => {
  stubApi({ 'GET config': supabaseConfig, 'GET me': DANA, 'GET deals': [] })
  const { auth, makeAuth } = standInAuth()
  const session = connected(new Session(makeAuth))
  await session.start()
  expect(makeAuth).toHaveBeenCalledWith('https://example.supabase.co', 'sb_publishable_example')
  expect(session.view()).toEqual({ status: 'signed-out', local: false })

  expect(await session.signIn('dana@example.com', 'right')).toBeNull()
  expect(auth.signInWithPassword).toHaveBeenCalledWith({
    email: 'dana@example.com',
    password: 'right',
  })
  expect(session.view()).toEqual({ status: 'signed-in', local: false, person: DANA })
  await api.get('deals')
  expect(tokensSent().slice(-2)).toEqual(['Bearer supabase-token', 'Bearer supabase-token'])
})

test('with Supabase, a sign-in the browser kept is picked up without signing in again', async () => {
  stubApi({ 'GET config': supabaseConfig, 'GET me': DANA })
  const session = connected(new Session(standInAuth({ kept: 'kept-token' }).makeAuth))
  await session.start()
  expect(session.view()).toEqual({ status: 'signed-in', local: false, person: DANA })
  expect(tokensSent().at(-1)).toBe('Bearer kept-token')
})

test('a wrong password gives one message that says neither field is the wrong one', async () => {
  stubApi({ 'GET config': supabaseConfig })
  const session = connected(new Session(standInAuth().makeAuth))
  await session.start()
  expect(await session.signIn('dana@example.com', 'wrong')).toBe(WRONG_PASSWORD)
  expect(session.view()).toEqual({ status: 'signed-out', local: false })
})

test("when Supabase can't be reached, signing in says so", async () => {
  stubApi({ 'GET config': supabaseConfig })
  const { auth, makeAuth } = standInAuth()
  auth.signInWithPassword.mockResolvedValueOnce({
    data: { session: null },
    error: new AuthRetryableFetchError('Failed to fetch', 0),
  })
  const session = connected(new Session(makeAuth))
  await session.start()
  expect(await session.signIn('dana@example.com', 'right')).toBe(SIGN_IN_UNREACHABLE)
})

test('signing out forgets the token, and only in this browser', async () => {
  stubApi({ 'GET config': supabaseConfig, 'GET me': DANA })
  const { auth, makeAuth } = standInAuth({ kept: 'kept-token' })
  const session = connected(new Session(makeAuth))
  await session.start()
  await session.signOut()
  expect(session.view()).toEqual({ status: 'signed-out', local: false })
  expect(session.currentToken()).toBeNull()
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
})

test('signing out on this computer forgets the kept token', async () => {
  localStorage.setItem(localTokenKey, 'local-token')
  stubApi({ 'GET config': { sign_in: 'local' }, 'GET me': LOCAL_USER })
  const session = connected(new Session())
  await session.start()
  await session.signOut()
  expect(session.view()).toEqual({ status: 'signed-out', local: true })
  expect(localStorage.getItem(localTokenKey)).toBeNull()
})

test('a request the API refuses for want of a sign-in signs out', async () => {
  localStorage.setItem(localTokenKey, 'local-token')
  stubApi({ 'GET config': { sign_in: 'local' }, 'GET me': LOCAL_USER, 'GET deals': new Reply(401) })
  const session = connected(new Session())
  await session.start()
  await expect(api.get('deals')).rejects.toThrow('Sign in to carry on')
  expect(session.view()).toEqual({ status: 'signed-out', local: true })
  expect(session.currentToken()).toBeNull()
  expect(localStorage.getItem(localTokenKey)).toBeNull()
})

test('a kept token the API no longer takes shows the sign-in screen', async () => {
  localStorage.setItem(localTokenKey, 'old-token')
  stubApi({ 'GET config': { sign_in: 'local' }, 'GET me': new Reply(401) })
  const session = connected(new Session())
  await session.start()
  expect(session.view()).toEqual({ status: 'signed-out', local: true })
})

test('Supabase ending the sign-in, as when it can no longer be renewed, signs out', async () => {
  stubApi({ 'GET config': supabaseConfig, 'GET me': DANA })
  const { makeAuth, end } = standInAuth({ kept: 'kept-token' })
  const session = connected(new Session(makeAuth))
  await session.start()
  end()
  expect(session.view()).toEqual({ status: 'signed-out', local: false })
})

test("when the API doesn't answer, it says so, and trying again carries on", async () => {
  let answering = false
  stubApi({
    'GET config': () => (answering ? { sign_in: 'local' } : new Reply(503)),
  })
  const session = connected(new Session())
  await session.start()
  expect(session.view()).toEqual({ status: 'unreachable' })
  answering = true
  await session.start()
  expect(session.view()).toEqual({ status: 'signed-out', local: true })
})

test('starting twice at once, as strict mode does, asks the API once', async () => {
  const { requests } = stubApi({ 'GET config': { sign_in: 'local' } })
  const session = connected(new Session())
  await Promise.all([session.start(), session.start()])
  expect(requests).toHaveLength(1)
})

test('a listener hears each change, until it stops listening', async () => {
  stubApi({ 'GET config': { sign_in: 'local' } })
  const session = new Session()
  const heard = vi.fn()
  const stop = session.subscribe(heard)
  await session.start()
  expect(heard).toHaveBeenCalled()
  heard.mockClear()
  stop()
  await session.start()
  expect(heard).not.toHaveBeenCalled()
})
