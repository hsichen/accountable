import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { makeDeal } from '../lib/testing'
import { Reply, renderApp } from '../test-app'
import { makeContact, makeOrganization, openedOrganization } from './testing'

const maya = makeContact()
const theo = makeContact({ id: 2, name: 'Theo Lindqvist', status: 'Lead', job_title: null })
const lighting = makeDeal({
  id: 1,
  name: 'Lobby lighting',
  stage: 'Proposal',
  value: 64_000,
  organization_id: 1,
  organization_name: 'Harbor & Pine Hotels',
})

const harbor = openedOrganization({
  open_deal_count: 1,
  open_value: 64_000,
  contacts: [maya, theo],
  deals: [lighting],
})

const region = (name: string) => within(screen.getByRole('region', { name }))
const detail = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling!

test("an organization's page shows its open deals, details, contacts and deals", async () => {
  renderApp('/organizations/1', { 'GET organizations/1': harbor })
  expect(
    await screen.findByRole('heading', { name: 'Harbor & Pine Hotels', level: 1 }),
  ).toBeTruthy()
  expect(screen.getByText(/1 open deal worth/).textContent).toBe('1 open deal worth $64,000')

  expect(detail('Industry').textContent).toBe('Hospitality')
  const website = within(detail('Website') as HTMLElement).getByRole('link')
  expect(website.textContent).toBe('harborandpine.example.com')
  expect(website.getAttribute('href')).toBe('https://harborandpine.example.com/')
  expect(detail('Notes').textContent).toBe(
    'Four hotels along the coast. Work has to fit around guests.',
  )

  const contacts = region('Contacts')
  expect(contacts.getByRole('link', { name: 'Maya Okafor' }).getAttribute('href')).toBe(
    '/contacts/1',
  )
  expect(contacts.getByText('Facilities manager')).toBeTruthy()
  expect(contacts.getByText('Lead')).toBeTruthy()
  expect(region('Deals').getByRole('link', { name: 'Lobby lighting' }).getAttribute('href')).toBe(
    '/deals/1',
  )
})

test('an organization with nothing yet says so', async () => {
  renderApp('/organizations/3', {
    'GET organizations/3': openedOrganization({
      id: 3,
      name: 'Solace Spa',
      website: null,
      industry: null,
      notes: null,
    }),
  })
  expect((await screen.findByText(/open deals worth/)).textContent).toBe('0 open deals worth $0')
  for (const label of ['Industry', 'Website', 'Notes']) {
    expect(detail(label).textContent).toBe('Not set')
  }
  expect(region('Contacts').getByText('No contacts here yet.')).toBeTruthy()
  expect(region('Deals').getByText('No deals here yet.')).toBeTruthy()
})

test('editing the organization saves the change and shows it', async () => {
  let shown = harbor
  const { requests } = renderApp('/organizations/1', {
    'GET organizations/1': () => shown,
    'GET organizations': [makeOrganization()],
    'PATCH organizations/1': ({ body }: { body: object }) => {
      shown = { ...harbor, ...body }
      return shown
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit organization' }))
  const name = form.getByRole('textbox', { name: 'Name' })
  await userEvent.clear(name)
  await userEvent.type(name, 'Harbor & Pine Resorts')
  await userEvent.click(form.getByRole('button', { name: 'Save changes' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'PATCH')?.body).toMatchObject({
    name: 'Harbor & Pine Resorts',
  })
  expect(await screen.findByRole('heading', { name: 'Harbor & Pine Resorts' })).toBeTruthy()
})

test('adding a contact here adds them to this organization', async () => {
  const { requests } = renderApp('/organizations/1', {
    'GET organizations/1': harbor,
    'GET organizations': [makeOrganization()],
    'POST contacts': makeContact({ id: 5, name: 'Ines Duarte' }),
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Add contact' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add contact' }))
  expect((form.getByRole('combobox', { name: 'Organization' }) as HTMLInputElement).value).toBe(
    'Harbor & Pine Hotels',
  )
  await userEvent.type(form.getByRole('textbox', { name: 'Name' }), 'Ines Duarte')
  await userEvent.click(form.getByRole('button', { name: 'Add contact' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'POST')?.body).toMatchObject({
    name: 'Ines Duarte',
    organization_id: 1,
  })
})

test('adding a deal here starts it with this organization', async () => {
  renderApp('/organizations/1', {
    'GET organizations/1': harbor,
    'GET organizations': [makeOrganization()],
    'GET contacts': [maya],
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Add deal here' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add deal' }))
  expect((form.getByRole('combobox', { name: 'Organization' }) as HTMLInputElement).value).toBe(
    'Harbor & Pine Hotels',
  )
  expect((form.getByRole('combobox', { name: 'Main contact' }) as HTMLInputElement).value).toBe('')
})

test('deleting the organization goes back to the organizations', async () => {
  const { router, requests } = renderApp('/organizations/1', {
    'GET organizations/1': harbor,
    'DELETE organizations/1': undefined,
    'GET organizations': [],
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Delete organization' }))

  expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeTruthy()
  expect(router.state.location.pathname).toBe('/organizations')
  expect(requests.some(({ method }) => method === 'DELETE')).toBe(true)
})

test("an organization that doesn't exist says so, with the way to the organizations", async () => {
  renderApp('/organizations/9', { 'GET organizations/9': new Reply(404) })
  expect(await screen.findByText('This organization no longer exists')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Go to Organizations' }).getAttribute('href')).toBe(
    '/organizations',
  )
})
