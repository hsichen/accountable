import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { NOT_RESPONDING } from '../lib/api'
import { Session } from '../lib/session'
import { makeOrganization } from '../pages/testing'
import { LOCAL_USER, Reply, renderApp } from '../test-app'
import { computer } from '../test-computer'

test('signed out, any address shows the sign-in screen, and signing in opens its page', async () => {
  const session = new Session()
  const { router } = renderApp(
    '/organizations',
    {
      'GET config': { sign_in: 'local' },
      'POST local-sign-in': { token: 'local-token' },
      'GET me': LOCAL_USER,
      'GET organizations': [makeOrganization()],
    },
    { session },
  )
  await act(() => session.start())
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
  expect(router.state.location.pathname).toBe('/organizations')

  await userEvent.click(screen.getByRole('button', { name: 'Sign in as Local user' }))
  expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Harbor & Pine Hotels' })).toBeTruthy()
})

test('signing out shows the sign-in screen and leaves no records in the browser', async () => {
  const session = Session.signedInAs(LOCAL_USER)
  const { client } = renderApp(
    '/organizations',
    { 'GET organizations': [makeOrganization()], 'GET config': { sign_in: 'local' } },
    { session },
  )
  expect(await screen.findByRole('link', { name: 'Harbor & Pine Hotels' })).toBeTruthy()
  expect(client.getQueryData(['organizations'])).toBeTruthy()

  await act(() => session.signOut())
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
  expect(screen.queryByText('Harbor & Pine Hotels')).toBeNull()
  expect(client.getQueryCache().getAll()).toEqual([])
})

test('while it finds out who is signed in, it says it is loading', () => {
  renderApp('/', { 'GET config': new Promise(() => {}) }, { session: new Session() })
  expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('Loading')
})

test("when the API doesn't answer, it says so, and Try again carries on", async () => {
  let answering = false
  const session = new Session()
  renderApp(
    '/',
    { 'GET config': () => (answering ? { sign_in: 'local' } : new Reply(503)) },
    { session },
  )
  await act(() => session.start())
  expect(within(screen.getByRole('alert')).getByText(NOT_RESPONDING)).toBeTruthy()

  answering = true
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy()
})

test('signed out, the screen follows the computer between light and dark, like any other', async () => {
  const session = new Session()
  renderApp('/', { 'GET config': { sign_in: 'local' } }, { session })
  await act(() => session.start())
  expect(document.documentElement.dataset.mode).toBe('light')
  act(() => computer.set('(prefers-color-scheme: dark)', true))
  expect(document.documentElement.dataset.mode).toBe('dark')
})
