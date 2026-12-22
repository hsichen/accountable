import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { currentDay, daysAgo } from '../lib/dates'
import { makeDeal } from '../lib/testing'
import { Reply, renderApp } from '../test-app'
import {
  makeActivity,
  makeContact,
  makeOrganization,
  makeStageChange,
  openedContact,
} from './testing'

const inDays = (days: number) => currentDay().add({ days }).toString()

const lighting = makeDeal({
  id: 1,
  name: 'Lobby lighting',
  stage: 'Proposal',
  value: 64_000,
  close_date: inDays(20),
})
const sensors = makeDeal({ id: 2, name: 'Occupancy sensors', close_date: inDays(5) })
const signage = makeDeal({ id: 3, name: 'Signage', stage: 'Lost', close_date: daysAgo(30) })
const pool = makeDeal({ id: 4, name: 'Pool lights', stage: 'Won', close_date: daysAgo(3) })

const maya = openedContact({
  deals: [signage, lighting, pool, sensors],
  timeline: [
    makeActivity({ description: 'Walked the lobby with Maya' }),
    makeStageChange({
      about: { kind: 'deal', id: 1, name: 'Lobby lighting', organization_name: null },
    }),
  ],
})

const region = (name: string) => within(screen.getByRole('region', { name }))
const detail = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling!

test("a contact's page shows who they are and their details", async () => {
  renderApp('/contacts/1', { 'GET contacts/1': maya })
  expect(await screen.findByRole('heading', { name: 'Maya Okafor', level: 1 })).toBeTruthy()
  expect(screen.getByText('Facilities manager, Harbor & Pine Hotels')).toBeTruthy()

  expect(detail('Status').textContent).toBe('Customer')
  expect(
    within(detail('Organization') as HTMLElement)
      .getByRole('link')
      .getAttribute('href'),
  ).toBe('/organizations/1')
  expect(detail('Job title').textContent).toBe('Facilities manager')
  expect(
    within(detail('Email') as HTMLElement)
      .getByRole('link')
      .getAttribute('href'),
  ).toBe('mailto:maya@harborandpine.example.com')
  expect(detail('Phone').textContent).toBe('555 0142')
})

test("details a contact doesn't have say they're not set, and their status stands in", async () => {
  renderApp('/contacts/2', {
    'GET contacts/2': openedContact({
      id: 2,
      name: 'Wren Abbott',
      status: 'Lead',
      job_title: null,
      organization_id: null,
      organization_name: null,
      email: null,
      phone: null,
    }),
  })
  expect(await screen.findByRole('heading', { name: 'Wren Abbott' })).toBeTruthy()
  expect(screen.getByText('Lead', { selector: 'p' })).toBeTruthy()
  for (const label of ['Organization', 'Job title', 'Email', 'Phone']) {
    expect(detail(label).textContent).toBe('Not set')
  }
  expect(region('Deals').getByText('No deals here yet.')).toBeTruthy()
})

test('their deals list the open ones first, soonest to close, then the closed ones, latest first', async () => {
  renderApp('/contacts/1', { 'GET contacts/1': maya })
  const deals = await screen.findByRole('region', { name: 'Deals' })
  const listed = within(deals)
    .getAllByRole('listitem')
    .map((item) => within(item).getByRole('link').textContent)
  expect(listed).toEqual(['Occupancy sensors', 'Lobby lighting', 'Pool lights', 'Signage'])
  expect(within(deals).getByRole('link', { name: 'Lobby lighting' }).getAttribute('href')).toBe(
    '/deals/1',
  )
  expect(within(deals).getByText('$64,000')).toBeTruthy()
})

test('their timeline shows what happened, and which deal it was on', async () => {
  renderApp('/contacts/1', { 'GET contacts/1': maya })
  const timeline = within(await screen.findByRole('region', { name: 'Timeline' }))
  expect(timeline.getByText('Walked the lobby with Maya')).toBeTruthy()
  expect(timeline.getByText('Moved from New to Qualified')).toBeTruthy()
  expect(timeline.getByRole('link', { name: 'Lobby lighting' }).getAttribute('href')).toBe(
    '/deals/1',
  )
})

test('editing the contact saves the change and shows it', async () => {
  let shown = maya
  const { requests } = renderApp('/contacts/1', {
    'GET contacts/1': () => shown,
    'GET organizations': [makeOrganization()],
    'PATCH contacts/1': ({ body }: { body: object }) => {
      shown = { ...maya, ...body }
      return shown
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit contact' }))
  const phone = form.getByRole('textbox', { name: 'Phone' })
  await userEvent.clear(phone)
  await userEvent.type(phone, '555 0199')
  await userEvent.click(form.getByRole('button', { name: 'Save changes' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'PATCH')?.body).toMatchObject({
    phone: '555 0199',
  })
  await waitFor(() => expect(detail('Phone').textContent).toBe('555 0199'))
})

test('adding a deal here starts it with this contact and their organization', async () => {
  renderApp('/contacts/1', {
    'GET contacts/1': maya,
    'GET organizations': [makeOrganization()],
    'GET contacts': [makeContact()],
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Add deal here' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add deal' }))
  expect((form.getByRole('combobox', { name: 'Main contact' }) as HTMLInputElement).value).toBe(
    'Maya Okafor',
  )
  expect((form.getByRole('combobox', { name: 'Organization' }) as HTMLInputElement).value).toBe(
    'Harbor & Pine Hotels',
  )
})

test('deleting the contact goes back to the contacts, where they no longer are', async () => {
  const { router, requests } = renderApp('/contacts/1', {
    'GET contacts/1': maya,
    'DELETE contacts/1': undefined,
    'GET contacts': [],
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete Maya Okafor?' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Delete contact' }))

  expect(await screen.findByRole('heading', { name: 'Contacts' })).toBeTruthy()
  expect(router.state.location.pathname).toBe('/contacts')
  expect(requests.some(({ method, path }) => method === 'DELETE' && path === 'contacts/1')).toBe(
    true,
  )
  // The page of the contact that's gone isn't asked for again.
  expect(
    requests.filter(({ method, path }) => method === 'GET' && path === 'contacts/1'),
  ).toHaveLength(1)
})

test("a contact that doesn't exist says so, with the way to the contacts", async () => {
  renderApp('/contacts/9', { 'GET contacts/9': new Reply(404) })
  expect(await screen.findByText('This contact no longer exists')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Go to Contacts' }).getAttribute('href')).toBe(
    '/contacts',
  )
})

test("when the contact can't be loaded, it says so", async () => {
  renderApp('/contacts/1', { 'GET contacts/1': new Reply(500) })
  expect((await screen.findByRole('alert')).textContent).toContain("Accountable isn't responding")
})
