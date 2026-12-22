import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { Reply, renderApp } from '../test-app'
import { makeOrganization } from './testing'

const harbor = makeOrganization({
  contact_count: 2,
  deal_count: 3,
  open_deal_count: 2,
  open_value: 64_000,
})
const brightFern = makeOrganization({
  id: 2,
  name: 'Bright Fern Grocers',
  website: 'http://brightfern.example.com',
  industry: 'Retail',
  notes: null,
  contact_count: 1,
  open_deal_count: 1,
  open_value: 8_500,
})
const solace = makeOrganization({
  id: 3,
  name: 'Solace Spa',
  website: null,
  industry: null,
  notes: null,
})
const organizations = [solace, harbor, brightFern]

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]!.textContent)

const rowOf = (name: string) => screen.getByRole('link', { name }).closest('tr')!

test('the organizations are listed by name, with their website and figures', async () => {
  renderApp('/organizations', { 'GET organizations': organizations })
  expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeTruthy()
  expect(names()).toEqual(['Bright Fern Grocers', 'Harbor & Pine Hotels', 'Solace Spa'])

  const row = within(rowOf('Harbor & Pine Hotels'))
  expect(row.getByRole('link', { name: 'Harbor & Pine Hotels' }).getAttribute('href')).toBe(
    '/organizations/1',
  )
  // The website is shown without the part every address has, and opens in a new tab.
  const website = row.getByRole('link', { name: 'harborandpine.example.com' })
  expect(website.getAttribute('href')).toBe('https://harborandpine.example.com/')
  expect(website.getAttribute('target')).toBe('_blank')
  expect(row.getByText('$64,000')).toBeTruthy()
  expect(row.getByText('Hospitality')).toBeTruthy()

  expect(within(rowOf('Solace Spa')).getAllByRole('link')).toHaveLength(1)
})

test('sorting by open value puts the most valuable first when it goes the other way', async () => {
  renderApp('/organizations', { 'GET organizations': organizations })
  const openValue = await screen.findByRole('columnheader', { name: 'Open value' })
  await userEvent.click(within(openValue).getByRole('button'))
  expect(names()).toEqual(['Solace Spa', 'Bright Fern Grocers', 'Harbor & Pine Hotels'])
  await userEvent.click(within(openValue).getByRole('button'))
  expect(openValue.getAttribute('aria-sort')).toBe('descending')
  expect(names()).toEqual(['Harbor & Pine Hotels', 'Bright Fern Grocers', 'Solace Spa'])
})

test('a search finds an organization by its open value as shown', async () => {
  renderApp('/organizations', { 'GET organizations': organizations })
  const search = await screen.findByRole('searchbox', { name: 'Search organizations' })
  await userEvent.type(search, '$8,500')
  expect(names()).toEqual(['Bright Fern Grocers'])

  await userEvent.clear(search)
  await userEvent.type(search, 'nothing like this')
  expect(screen.getByText("No organizations match 'nothing like this'")).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(names()).toHaveLength(3)
})

test('adding an organization sends it, and the list shows it', async () => {
  const added = makeOrganization({ id: 4, name: 'Quillstone Books', industry: 'Retail' })
  let listed = organizations
  const { requests } = renderApp('/organizations', {
    'GET organizations': () => listed,
    'POST organizations': () => {
      listed = [...organizations, added]
      return added
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Add organization' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add organization' }))
  await userEvent.type(form.getByRole('textbox', { name: 'Name' }), 'Quillstone Books')
  await userEvent.click(form.getByRole('button', { name: 'Add organization' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'POST')?.body).toEqual({
    name: 'Quillstone Books',
    website: '',
    industry: '',
    notes: '',
  })
  expect(await screen.findByRole('link', { name: 'Quillstone Books' })).toBeTruthy()
})

test('editing an organization starts from what it has and saves the change', async () => {
  const { requests } = renderApp('/organizations', {
    'GET organizations': organizations,
    'PATCH organizations/2': { ...brightFern, industry: 'Grocery' },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Bright Fern Grocers' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit organization' }))
  expect((form.getByRole('textbox', { name: 'Website' }) as HTMLInputElement).value).toBe(
    'http://brightfern.example.com',
  )
  await userEvent.type(form.getByRole('textbox', { name: 'Notes' }), 'Deliveries before 7 AM.')
  await userEvent.click(form.getByRole('button', { name: 'Save changes' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'PATCH')).toMatchObject({
    path: 'organizations/2',
    body: { name: 'Bright Fern Grocers', notes: 'Deliveries before 7 AM.' },
  })
})

test('deleting an organization says its contacts and deals are kept, then takes it off', async () => {
  let listed = organizations
  renderApp('/organizations', {
    'GET organizations': () => listed,
    'DELETE organizations/1': () => {
      listed = [solace, brightFern]
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Harbor & Pine Hotels' }))
  const dialog = within(
    await screen.findByRole('alertdialog', { name: 'Delete Harbor & Pine Hotels?' }),
  )
  expect(
    dialog.getByText('Its 2 contacts and 3 deals will be kept, with no organization.'),
  ).toBeTruthy()
  await userEvent.click(dialog.getByRole('button', { name: 'Delete organization' }))

  await waitFor(() =>
    expect(screen.queryByRole('link', { name: 'Harbor & Pine Hotels' })).toBeNull(),
  )
  expect(names()).toEqual(['Bright Fern Grocers', 'Solace Spa'])
})

test('a delete that fails keeps the dialog open and says why', async () => {
  renderApp('/organizations', {
    'GET organizations': organizations,
    'DELETE organizations/3': new Reply(404),
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Solace Spa' }))
  const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete Solace Spa?' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Delete organization' }))
  expect((await dialog.findByRole('alert')).textContent).toContain('This record no longer exists')
})

test('with no organizations yet, it says what goes here', async () => {
  renderApp('/organizations', { 'GET organizations': [] })
  expect(await screen.findByText('The companies you do business with go here.')).toBeTruthy()
})

test("when the organizations can't be loaded, it says so", async () => {
  renderApp('/organizations', { 'GET organizations': new Reply(500) })
  expect((await screen.findByRole('alert')).textContent).toContain("Accountable isn't responding")
})
