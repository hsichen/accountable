import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { SIGN_IN_UNREACHABLE, Session, WRONG_PASSWORD } from '../lib/session'
import { makeDeal, standInAuth, supabaseConfig } from '../lib/testing'
import type { Person } from '../lib/types'
import { type Answers, LOCAL_USER, renderApp } from '../test-app'

const DANA: Person = { id: 'dana-id', name: 'Dana Reyes', email: 'dana@example.com' }

/** The app at an address, with nobody signed in yet. */
async function signedOutAt(address: string, answers: Answers = {}, stand = standInAuth()) {
  const session = new Session(stand.makeAuth)
  const view = renderApp(
    address,
    { 'GET config': supabaseConfig, 'GET me': DANA, ...answers },
    { session },
  )
  await act(() => session.start())
  return { ...view, ...stand }
}

const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement
const signInButton = () => screen.getByRole('button', { name: /^Sign in|Signing in/ })

test('the screen stands on its own, with the cursor in Email and nothing to sign up', async () => {
  await signedOutAt('/')
  expect(screen.getByText('Accountable')).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Sign in', level: 1 })).toBeTruthy()
  expect(document.activeElement).toBe(field('Email'))
  expect(screen.queryByRole('banner')).toBeNull()
  expect(screen.queryByRole('navigation')).toBeNull()
  expect(screen.queryAllByRole('link')).toEqual([])
})

test('browsers and password managers can fill both fields', async () => {
  await signedOutAt('/')
  expect([field('Email').type, field('Email').autocomplete]).toEqual(['email', 'username'])
  expect([field('Password').type, field('Password').autocomplete]).toEqual([
    'password',
    'current-password',
  ])
})

test('Enter signs in, and the page that was asked for opens', async () => {
  const { auth } = await signedOutAt('/deals/12', {
    'GET deals/12': { ...makeDeal({ id: 12, name: 'Warehouse LED upgrade' }), timeline: [] },
  })
  await userEvent.type(field('Email'), ' dana@example.com ')
  await userEvent.type(field('Password'), 'right{Enter}')
  expect(auth.signInWithPassword).toHaveBeenCalledWith({
    email: 'dana@example.com',
    password: 'right',
  })
  expect(await screen.findByRole('heading', { name: 'Warehouse LED upgrade' })).toBeTruthy()
  expect(screen.getByRole('navigation', { name: 'Sections' })).toBeTruthy()
})

test('while it waits, the button says so and does nothing more', async () => {
  const stand = standInAuth()
  let answer: () => void = () => {}
  stand.auth.signInWithPassword.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        answer = () => resolve({ data: { session: { access_token: 'token' } }, error: null })
      }),
  )
  await signedOutAt('/', { 'GET dashboard': new Promise(() => {}) }, stand)
  await userEvent.type(field('Email'), 'dana@example.com')
  await userEvent.type(field('Password'), 'right')
  await userEvent.click(signInButton())
  expect(signInButton().textContent).toBe('Signing in…')
  expect((signInButton() as HTMLButtonElement).disabled).toBe(true)
  await userEvent.type(field('Password'), '{Enter}')
  expect(stand.auth.signInWithPassword).toHaveBeenCalledTimes(1)
  await act(async () => answer())
})

test('empty fields say what to fill in, and nothing is sent', async () => {
  const { auth } = await signedOutAt('/')
  await userEvent.click(signInButton())
  expect(screen.getByText('Enter your email')).toBeTruthy()
  expect(screen.getByText('Enter your password')).toBeTruthy()
  expect(auth.signInWithPassword).not.toHaveBeenCalled()

  await userEvent.type(field('Email'), 'dana@example.com')
  await userEvent.click(signInButton())
  expect(screen.queryByText('Enter your email')).toBeNull()
  expect(screen.getByText('Enter your password')).toBeTruthy()
})

test("a wrong password gives one message, and doesn't say which field is wrong", async () => {
  await signedOutAt('/')
  await userEvent.type(field('Email'), 'dana@example.com')
  await userEvent.type(field('Password'), 'wrong{Enter}')
  expect((await screen.findByRole('alert')).textContent).toBe(WRONG_PASSWORD)
  expect(field('Email').getAttribute('aria-invalid')).toBeNull()
  expect(field('Password').getAttribute('aria-invalid')).toBeNull()
  // It can be tried again at once.
  expect(signInButton().textContent).toBe('Sign in')
})

test("when the sign-in service can't be reached, it says so", async () => {
  const stand = standInAuth()
  stand.auth.signInWithPassword.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await signedOutAt('/', {}, stand)
  await userEvent.type(field('Email'), 'dana@example.com')
  await userEvent.type(field('Password'), 'right{Enter}')
  expect((await screen.findByRole('alert')).textContent).toBe(SIGN_IN_UNREACHABLE)
})

test('on this computer, there are no fields, only a button to sign in as Local user', async () => {
  const { requests } = await signedOutAt('/organizations', {
    'GET config': { sign_in: 'local' },
    'POST local-sign-in': { token: 'local-token' },
    'GET me': LOCAL_USER,
    'GET organizations': [],
  })
  expect(screen.getByText('Running on this computer, with no Supabase settings.')).toBeTruthy()
  expect(screen.queryAllByRole('textbox')).toEqual([])
  const panel = within(screen.getByRole('region', { name: 'Sign in' }))
  expect(panel.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'Sign in as Local user',
  ])

  await userEvent.click(panel.getByRole('button'))
  expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeTruthy()
  await waitFor(() =>
    expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET config',
      'POST local-sign-in',
      'GET me',
      'GET organizations',
    ]),
  )
})
