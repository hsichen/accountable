import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { savedModeKey } from '../lib/mode'
import { Session } from '../lib/session'
import { LOCAL_USER, renderApp } from '../test-app'
import { computer } from '../test-computer'

const open = (session = Session.signedInAs(LOCAL_USER)) =>
  renderApp('/no-such-page', {}, { session })

const button = () => screen.findByRole('button', { name: 'Your menu' })

async function openMenu() {
  await userEvent.click(await button())
  return screen.findByRole('menu')
}

const theme = (choice: string) => screen.getByRole('menuitemradio', { name: choice })

test('the button shows your initials, and its name is "Your menu"', async () => {
  open(Session.signedInAs({ id: 'a', name: 'Dana Reyes', email: 'dana@example.com' }))
  expect((await button()).textContent).toBe('DR')
})

test('the menu shows your name and email', async () => {
  open()
  await openMenu()
  expect(screen.getByText('Local user')).toBeTruthy()
  expect(screen.getByText('local@example.com')).toBeTruthy()
})

test('the menu starts with System ticked, and the others not', async () => {
  open()
  await openMenu()
  expect(theme('System').getAttribute('aria-checked')).toBe('true')
  expect(theme('Light').getAttribute('aria-checked')).toBe('false')
  expect(theme('Dark').getAttribute('aria-checked')).toBe('false')
})

test('the three themes are a group called Theme', async () => {
  open()
  const menu = await openMenu()
  const group = within(menu).getByRole('group', { name: 'Theme' })
  expect(
    within(group)
      .getAllByRole('menuitemradio')
      .map((item) => item.textContent),
  ).toEqual(['Light', 'Dark', 'System'])
})

test('picking Dark switches at once, ticks it, and leaves the menu open', async () => {
  open()
  await openMenu()
  await userEvent.click(theme('Dark'))
  expect(document.documentElement.dataset.mode).toBe('dark')
  expect(localStorage.getItem(savedModeKey)).toBe('dark')
  expect(screen.getByRole('menu')).toBeTruthy()
  expect(theme('Dark').getAttribute('aria-checked')).toBe('true')
  expect(theme('System').getAttribute('aria-checked')).toBe('false')
})

test('picking System forgets the choice and follows the computer', async () => {
  localStorage.setItem(savedModeKey, 'dark')
  open()
  await openMenu()
  expect(theme('Dark').getAttribute('aria-checked')).toBe('true')
  await userEvent.click(theme('System'))
  expect(localStorage.getItem(savedModeKey)).toBeNull()
  expect(document.documentElement.dataset.mode).toBe('light')
  act(() => computer.set('(prefers-color-scheme: dark)', true))
  expect(document.documentElement.dataset.mode).toBe('dark')
})

test('a theme saved earlier applies while the menu is closed', async () => {
  localStorage.setItem(savedModeKey, 'dark')
  open()
  await button()
  expect(document.documentElement.dataset.mode).toBe('dark')
  expect(screen.queryByRole('menu')).toBeNull()
})

test('Sign out signs out without asking', async () => {
  const session = Session.signedInAs(LOCAL_USER)
  open(session)
  await openMenu()
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy()
  expect(session.view().status).toBe('signed-out')
})

test('it works by keyboard: Enter opens, arrows and Enter pick, Escape closes', async () => {
  open()
  ;(await button()).focus()
  await userEvent.keyboard('{Enter}')
  expect(await screen.findByRole('menu')).toBeTruthy()
  await userEvent.keyboard('{ArrowDown}{Enter}')
  const picked = ['Light', 'Dark', 'System'].filter(
    (name) => theme(name).getAttribute('aria-checked') === 'true',
  )
  expect(picked).toEqual(['Dark'])
  expect(document.documentElement.dataset.mode).toBe('dark')
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).toBeNull()
  const yourMenu = await button()
  await waitFor(() => expect(document.activeElement).toBe(yourMenu))
})
