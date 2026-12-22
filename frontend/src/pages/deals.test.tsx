import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { currentDay, daysAgo } from '../lib/dates'
import { makeDeal } from '../lib/testing'
import { Reply, renderApp } from '../test-app'
import { makeContact, makeOrganization } from './testing'

const inDays = (days: number) => currentDay().add({ days }).toString()

const lighting = makeDeal({
  id: 1,
  name: 'Lobby lighting',
  organization_id: 1,
  organization_name: 'Harbor & Pine Hotels',
  contact_id: 1,
  contact_name: 'Maya Okafor',
  stage: 'Proposal',
  value: 64_000,
  probability: 50,
  close_date: inDays(20),
  activity_count: 2,
})
const coolers = makeDeal({
  id: 2,
  name: 'Cooler LEDs',
  organization_id: 2,
  organization_name: 'Bright Fern Grocers',
  stage: 'Proposal',
  value: 12_000,
  probability: 50,
  close_date: daysAgo(4),
})
const sensors = makeDeal({
  id: 3,
  name: 'Occupancy sensors',
  stage: 'New',
  value: 8_500,
  probability: 10,
  close_date: inDays(40),
})
const brewhouse = makeDeal({
  id: 4,
  name: 'Brewhouse fixtures',
  stage: 'Won',
  value: 30_000,
  probability: 100,
  close_date: daysAgo(10),
})
const deals = [brewhouse, lighting, sensors, coolers]

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]!.textContent)

const rowOf = (name: string) => screen.getByRole('link', { name }).closest('tr')!

test('the deals are listed by stage, the soonest to close first within each', async () => {
  renderApp('/deals', { 'GET deals': deals })
  expect(await screen.findByRole('heading', { name: 'Deals' })).toBeTruthy()
  expect(names()).toEqual([
    'Occupancy sensors',
    'Cooler LEDs',
    'Lobby lighting',
    'Brewhouse fixtures',
  ])
  expect(screen.getByRole('columnheader', { name: 'Stage' }).getAttribute('aria-sort')).toBe(
    'ascending',
  )
})

test("each deal shows its links, stage, figures and close date, and says when it's late", async () => {
  renderApp('/deals', { 'GET deals': deals })
  const row = within(await waitFor(() => rowOf('Lobby lighting')))
  expect(row.getByRole('link', { name: 'Lobby lighting' }).getAttribute('href')).toBe('/deals/1')
  expect(row.getByRole('link', { name: 'Harbor & Pine Hotels' }).getAttribute('href')).toBe(
    '/organizations/1',
  )
  expect(row.getByRole('link', { name: 'Maya Okafor' }).getAttribute('href')).toBe('/contacts/1')
  expect(row.getByText('Proposal')).toBeTruthy()
  expect(row.getByText('$64,000')).toBeTruthy()
  expect(row.getByText('50%')).toBeTruthy()
  expect(row.queryByText(/late/)).toBeNull()

  expect(within(rowOf('Cooler LEDs')).getByText('4 days late')).toBeTruthy()
  // A won deal's date has passed, but it isn't late.
  expect(within(rowOf('Brewhouse fixtures')).queryByText(/late/)).toBeNull()
})

test.each([
  ['a stage', 'won', ['Brewhouse fixtures']],
  ['a value as shown', '$8,500', ['Occupancy sensors']],
  ['a probability as shown', '100%', ['Brewhouse fixtures']],
  ['lateness', 'days late', ['Cooler LEDs']],
  ['an organization', 'bright fern', ['Cooler LEDs']],
])('a search finds deals by %s', async (_, typed, found) => {
  renderApp('/deals', { 'GET deals': deals })
  await userEvent.type(await screen.findByRole('searchbox', { name: 'Search deals' }), typed)
  expect(names()).toEqual(found)
})

test('sorting by value puts the deals in order of value', async () => {
  renderApp('/deals', { 'GET deals': deals })
  const value = await screen.findByRole('columnheader', { name: 'Value' })
  await userEvent.click(within(value).getByRole('button'))
  expect(names()).toEqual([
    'Occupancy sensors',
    'Cooler LEDs',
    'Brewhouse fixtures',
    'Lobby lighting',
  ])
})

test('adding a deal sends it, and says it was added with a way to open it', async () => {
  const added = makeDeal({ id: 5, name: 'Gym floodlights', value: 15_000, close_date: inDays(30) })
  let listed = deals
  const { requests } = renderApp('/deals', {
    'GET deals': () => listed,
    'GET organizations': [makeOrganization()],
    'GET contacts': [makeContact()],
    'POST deals': () => {
      listed = [...deals, added]
      return added
    },
  })
  const head = (await screen.findByRole('heading', { name: 'Deals' })).parentElement!
  await userEvent.click(within(head).getByRole('button', { name: 'Add deal' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add deal' }))
  await userEvent.type(form.getByRole('textbox', { name: 'Name' }), 'Gym floodlights')
  await userEvent.type(form.getByRole('textbox', { name: 'Value' }), '15000')
  await userEvent.click(form.getByRole('spinbutton', { name: /month/ }))
  const [year, month, day] = added.close_date.split('-')
  await userEvent.keyboard(`${month}${day}${year}`)
  await userEvent.click(form.getByRole('button', { name: 'Add deal' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'POST')?.body).toEqual({
    name: 'Gym floodlights',
    stage: 'New',
    value: 15_000,
    close_date: added.close_date,
    probability: 10,
    organization_id: null,
    contact_id: null,
  })
  expect(await screen.findByText('Added Gym floodlights')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Open deal' }).getAttribute('href')).toBe('/deals/5')
  expect(screen.getByRole('link', { name: 'Gym floodlights' })).toBeTruthy()
})

test('editing a deal starts from what it has, and sends only what changed', async () => {
  const { requests } = renderApp('/deals', {
    'GET deals': deals,
    'GET organizations': [makeOrganization()],
    'GET contacts': [makeContact()],
    'PATCH deals/3': { ...sensors, value: 9_000 },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Occupancy sensors' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit deal' }))
  const value = form.getByRole('textbox', { name: 'Value' })
  expect((value as HTMLInputElement).value).toBe('8,500')

  await userEvent.clear(value)
  await userEvent.type(value, '9000')
  await userEvent.click(form.getByRole('button', { name: 'Save changes' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'PATCH')?.body).toEqual({ value: 9_000 })
})

test('deleting a deal says its activities go too, then takes it off the list', async () => {
  let listed = deals
  renderApp('/deals', {
    'GET deals': () => listed,
    'DELETE deals/1': () => {
      listed = [brewhouse, sensors, coolers]
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Lobby lighting' }))
  const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete Lobby lighting?' }))
  expect(dialog.getByText('Its 2 activities will be deleted.')).toBeTruthy()
  await userEvent.click(dialog.getByRole('button', { name: 'Delete deal' }))

  await waitFor(() => expect(screen.queryByRole('link', { name: 'Lobby lighting' })).toBeNull())
  expect(names()).toEqual(['Occupancy sensors', 'Cooler LEDs', 'Brewhouse fixtures'])
})

test('with no deals yet, it says what goes here', async () => {
  renderApp('/deals', { 'GET deals': [] })
  expect(
    await screen.findByText(
      'Your potential sales go here, from first conversation to won or lost.',
    ),
  ).toBeTruthy()
})

test("when the deals can't be loaded, it says so", async () => {
  renderApp('/deals', { 'GET deals': new Reply(500) })
  expect((await screen.findByRole('alert')).textContent).toContain("Accountable isn't responding")
})
