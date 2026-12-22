import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { Reply, renderApp } from '../test-app'
import { makeContact, makeOrganization } from './testing'

const maya = makeContact()
const theo = makeContact({
  id: 2,
  name: 'Theo Lindqvist',
  status: 'Lead',
  email: null,
  phone: null,
  job_title: 'Store manager',
  organization_id: 2,
  organization_name: 'Bright Fern Grocers',
})
const ana = makeContact({
  id: 3,
  name: 'ana Ruiz',
  status: 'Qualified',
  email: null,
  phone: '555 0177',
  job_title: null,
  organization_id: null,
  organization_name: null,
  activity_count: 3,
  deal_count: 1,
})
const contacts = [maya, theo, ana]
const organizations = [
  makeOrganization(),
  makeOrganization({ id: 2, name: 'Bright Fern Grocers', industry: 'Retail' }),
]

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]!.textContent)

const rowOf = (name: string) => screen.getByRole('link', { name }).closest('tr')!

test('the contacts are listed by name, with links to each one and to their organization', async () => {
  renderApp('/contacts', { 'GET contacts': contacts })
  expect(await screen.findByRole('heading', { name: 'Contacts' })).toBeTruthy()
  expect(names()).toEqual(['ana Ruiz', 'Maya Okafor', 'Theo Lindqvist'])

  const row = within(rowOf('Maya Okafor'))
  expect(row.getByRole('link', { name: 'Maya Okafor' }).getAttribute('href')).toBe('/contacts/1')
  expect(row.getByRole('link', { name: 'Harbor & Pine Hotels' }).getAttribute('href')).toBe(
    '/organizations/1',
  )
  expect(
    row.getByRole('link', { name: 'maya@harborandpine.example.com' }).getAttribute('href'),
  ).toBe('mailto:maya@harborandpine.example.com')
  expect(row.getByText('Facilities manager')).toBeTruthy()
  expect(row.getByText('555 0142')).toBeTruthy()

  // A contact with no organization or email has nothing to link to.
  expect(within(rowOf('ana Ruiz')).getAllByRole('link')).toHaveLength(1)
})

test('the status buttons count each status and show only the contacts with it', async () => {
  renderApp('/contacts', { 'GET contacts': contacts })
  const statuses = within(await screen.findByRole('group', { name: 'Status' }))
  expect(statuses.getByRole('button', { name: 'All 3' }).getAttribute('aria-pressed')).toBe('true')

  await userEvent.click(statuses.getByRole('button', { name: 'Leads 1' }))
  expect(names()).toEqual(['Theo Lindqvist'])
  await userEvent.click(statuses.getByRole('button', { name: 'Customers 1' }))
  expect(names()).toEqual(['Maya Okafor'])
  await userEvent.click(statuses.getByRole('button', { name: 'Qualified 1' }))
  expect(names()).toEqual(['ana Ruiz'])
})

test('a search finds contacts by any of their details', async () => {
  renderApp('/contacts', { 'GET contacts': contacts })
  await userEvent.type(
    await screen.findByRole('searchbox', { name: 'Search contacts' }),
    'bright fern',
  )
  expect(names()).toEqual(['Theo Lindqvist'])
})

test('sorting by a column puts contacts without it last', async () => {
  renderApp('/contacts', { 'GET contacts': contacts })
  const jobTitle = await screen.findByRole('columnheader', { name: 'Job title' })
  await userEvent.click(within(jobTitle).getByRole('button'))
  expect(jobTitle.getAttribute('aria-sort')).toBe('ascending')
  expect(names()).toEqual(['Maya Okafor', 'Theo Lindqvist', 'ana Ruiz'])
})

test('adding a contact sends it, and the list shows it', async () => {
  const added = makeContact({ id: 4, name: 'Wren Abbott', status: 'Lead', organization_id: null })
  let listed = contacts
  const { requests } = renderApp('/contacts', {
    'GET contacts': () => listed,
    'GET organizations': organizations,
    'POST contacts': () => {
      listed = [...contacts, added]
      return added
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Add contact' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add contact' }))
  await userEvent.type(form.getByRole('textbox', { name: 'Name' }), 'Wren Abbott')
  await userEvent.type(form.getByRole('textbox', { name: 'Job title' }), 'Owner')
  await userEvent.click(form.getByRole('button', { name: 'Add contact' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'POST')?.body).toEqual({
    name: 'Wren Abbott',
    status: 'Lead',
    job_title: 'Owner',
    email: '',
    phone: '',
    organization_id: null,
  })
  expect(await screen.findByRole('link', { name: 'Wren Abbott' })).toBeTruthy()
})

test('editing a contact starts from what it has, and sends only what changed', async () => {
  const { requests } = renderApp('/contacts', {
    'GET contacts': contacts,
    'GET organizations': organizations,
    'PATCH contacts/1': { ...maya, job_title: 'Head of facilities' },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Maya Okafor' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit contact' }))
  const jobTitle = form.getByRole('textbox', { name: 'Job title' })
  expect((jobTitle as HTMLInputElement).value).toBe('Facilities manager')

  await userEvent.clear(jobTitle)
  await userEvent.type(jobTitle, 'Head of facilities')
  await userEvent.click(form.getByRole('button', { name: 'Save changes' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'PATCH')?.body).toEqual({
    name: 'Maya Okafor',
    status: 'Customer',
    job_title: 'Head of facilities',
    email: 'maya@harborandpine.example.com',
    phone: '555 0142',
  })
})

test('deleting a contact says what happens to their records, then takes them off the list', async () => {
  let listed = contacts
  const { requests } = renderApp('/contacts', {
    'GET contacts': () => listed,
    'DELETE contacts/3': () => {
      listed = [maya, theo]
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete ana Ruiz' }))
  const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete ana Ruiz?' }))
  expect(
    dialog.getByText(
      'Their 3 activities will be deleted. Their 1 deal will be kept, with no main contact.',
    ),
  ).toBeTruthy()
  await userEvent.click(dialog.getByRole('button', { name: 'Delete contact' }))

  await waitFor(() => expect(screen.queryByRole('link', { name: 'ana Ruiz' })).toBeNull())
  expect(requests.some(({ method, path }) => method === 'DELETE' && path === 'contacts/3')).toBe(
    true,
  )
  expect(names()).toEqual(['Maya Okafor', 'Theo Lindqvist'])
})

test('cancelling a delete keeps the contact', async () => {
  const { requests } = renderApp('/contacts', { 'GET contacts': contacts })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Maya Okafor' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(requests.some(({ method }) => method === 'DELETE')).toBe(false)
  expect(screen.getByRole('link', { name: 'Maya Okafor' })).toBeTruthy()
})

test('with no contacts yet, it says what goes here and offers to add one', async () => {
  renderApp('/contacts', { 'GET contacts': [] })
  expect(
    await screen.findByText('The people you deal with go here, from new leads to customers.'),
  ).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Add contact' })).toBeTruthy()
})

test("when the contacts can't be loaded, it says so and can try again", async () => {
  let fails = true
  renderApp('/contacts', {
    'GET contacts': () => (fails ? new Reply(500) : contacts),
  })
  const problem = await screen.findByRole('alert')
  expect(problem.textContent).toContain("Accountable isn't responding")

  fails = false
  await userEvent.click(within(problem).getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('link', { name: 'Maya Okafor' })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})
