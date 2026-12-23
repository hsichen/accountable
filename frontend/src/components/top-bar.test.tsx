import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from '../test-app'

const open = async () => {
  renderApp('/no-such-page', {})
  return within(await screen.findByRole('banner'))
}

test('the sections come in order, and the current one is marked', async () => {
  renderApp('/deals', { 'GET deals': [] })
  const sections = within(await screen.findByRole('navigation', { name: 'Sections' }))
  expect(sections.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Dashboard',
    'Organizations',
    'Contacts',
    'Deals',
    'Pipeline',
  ])
  expect(sections.getByRole('link', { name: 'Deals' }).getAttribute('aria-current')).toBe('page')
})

test('Add deal comes before the initials button, at the right end', async () => {
  const bar = await open()
  const addDeal = bar.getByRole('button', { name: 'Add deal' })
  const yourMenu = bar.getByRole('button', { name: 'Your menu' })
  expect(addDeal.compareDocumentPosition(yourMenu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(yourMenu.textContent).toBe('LU')
})

test('the search box sits between the sections and the actions', async () => {
  const bar = await open()
  const sections = bar.getByRole('navigation', { name: 'Sections' })
  const search = bar.getByRole('combobox', { name: 'Search organizations, contacts and deals' })
  const addDeal = bar.getByRole('button', { name: 'Add deal' })
  const follows = (first: Node, second: Node) =>
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
  expect(follows(sections, search)).toBeTruthy()
  expect(follows(search, addDeal)).toBeTruthy()
})

test('there is no dark mode toggle', async () => {
  const bar = await open()
  expect(bar.queryByRole('button', { name: 'Dark mode' })).toBeNull()
})
