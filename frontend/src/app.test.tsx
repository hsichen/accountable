import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { App } from './app'
import type { Dashboard } from './lib/types'
import { localTokenKey } from './lib/session'
import { LOCAL_USER, renderApp, stubApi } from './test-app'

const menu = () => within(screen.getByRole('navigation', { name: 'Sections' }))

test('an address with no page offers the way back to the dashboard', async () => {
  const { unanswered } = renderApp('/no-such-page', {})
  expect(await screen.findByText("There's no page at this address")).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Go to the dashboard' }).getAttribute('href')).toBe('/')
  expect(screen.getByRole('navigation', { name: 'Sections' })).toBeTruthy()
  expect(unanswered).toEqual([])
})

test('the menu links to every section, and marks the one that is open', async () => {
  renderApp('/deals', { 'GET deals': [], 'GET organizations': [] })
  expect(await screen.findByRole('heading', { name: 'Deals' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Accountable' }).getAttribute('href')).toBe('/')
  expect(
    menu()
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')]),
  ).toEqual([
    ['Dashboard', '/'],
    ['Organizations', '/organizations'],
    ['Contacts', '/contacts'],
    ['Deals', '/deals'],
    ['Pipeline', '/pipeline'],
  ])
  expect(menu().getByRole('link', { name: 'Deals' }).getAttribute('aria-current')).toBe('page')

  await userEvent.click(menu().getByRole('link', { name: 'Organizations' }))
  expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeTruthy()
  expect(menu().getByRole('link', { name: 'Organizations' }).getAttribute('aria-current')).toBe(
    'page',
  )
  expect(menu().getByRole('link', { name: 'Deals' }).getAttribute('aria-current')).toBeNull()
})

test("the menu's Add deal button opens a new deal's form on any page", async () => {
  renderApp('/no-such-page', { 'GET organizations': [], 'GET contacts': [] })
  const header = within(screen.getByRole('banner'))
  await userEvent.click(header.getByRole('button', { name: 'Add deal' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add deal' }))
  expect((form.getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('')

  await userEvent.click(form.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

test('the app opens at the dashboard', async () => {
  const dashboard: Dashboard = {
    open_pipeline: 0,
    expected_revenue: 0,
    months: [],
    funnel: [],
    follow_ups: [],
    recent: [],
  }
  localStorage.setItem(localTokenKey, 'local-token')
  const { requests } = stubApi({
    'GET config': { sign_in: 'local' },
    'GET me': LOCAL_USER,
    'GET dashboard': dashboard,
  })
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Where our deals go' })).toBeTruthy()
  expect(menu().getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page')
  // Signed in with the token this browser kept, without signing in again.
  expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
    'GET config',
    'GET me',
    'GET dashboard',
  ])
})
