import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addedByDana, makeDeal } from '../lib/testing'
import type { Contact, OpenedContact, OpenedOrganization, Organization } from '../lib/types'
import { Reply, renderApp } from '../test-app'

const organization = (fields: Partial<Organization>): Organization => ({
  id: 1,
  name: 'Northside Clinic',
  website: null,
  industry: 'Healthcare',
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_deal_count: 0,
  open_value: 0,
  ...addedByDana,
  ...fields,
})

const contact = (fields: Partial<Contact>): Contact => ({
  id: 1,
  name: 'Dana Reyes',
  email: null,
  phone: null,
  job_title: null,
  status: 'Lead',
  organization_id: null,
  organization_name: null,
  activity_count: 0,
  deal_count: 0,
  ...addedByDana,
  ...fields,
})

const organizations = [
  organization({ id: 1, name: 'Northside Clinic' }),
  organization({ id: 2, name: 'Vantry Logistics', industry: 'Logistics' }),
]

const contacts = [
  contact({ id: 3, name: 'Sam Okafor', organization_id: 2, organization_name: 'Vantry Logistics' }),
  contact({ id: 4, name: 'Dana Reyes', organization_id: 1, organization_name: 'Northside Clinic' }),
  contact({ id: 5, name: 'Lee Park' }),
]

const lists = { 'GET organizations': organizations, 'GET contacts': contacts }

beforeEach(() => {
  // A Friday morning. Only the clock is fake, so typing and clicking still work.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T10:45:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

const dialog = () => screen.getByRole('dialog')
const box = (name: string | RegExp) =>
  within(dialog()).getByRole('textbox', { name }) as HTMLInputElement
const picker = (name: string) =>
  within(dialog()).getByRole('combobox', { name }) as HTMLInputElement
const dateBox = (name: RegExp) => within(dialog()).getByRole('group', { name })
const shownDate = (name: RegExp) =>
  within(dateBox(name))
    .getAllByRole('spinbutton')
    .map((part) => part.textContent)
    .join('/')
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const problemWith = (field: HTMLElement) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join('')
const dateProblem = (name: RegExp) =>
  problemWith(within(dateBox(name)).getByRole('spinbutton', { name: /year/ }))
const sent = (requests: { method: string; body: unknown }[], method: string) =>
  requests.find((request) => request.method === method)?.body

async function typeDate(name: RegExp, typed: string) {
  await userEvent.click(within(dateBox(name)).getByRole('spinbutton', { name: /month/ }))
  await userEvent.keyboard(typed)
}

async function choose(field: string, typed: string, option: string | RegExp) {
  await userEvent.type(picker(field), typed)
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

async function chooseStage(stage: string) {
  await userEvent.click(within(dialog()).getByRole('button', { name: /Stage/ }))
  await userEvent.click(await screen.findByRole('option', { name: stage }))
}

async function openDeals(answers: Record<string, unknown> = {}) {
  const app = renderApp('/deals', { 'GET deals': [], ...lists, ...answers })
  await screen.findByRole('heading', { name: 'Deals' })
  return app
}

const addFromHeader = () =>
  userEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Add deal' }))

test('adding a deal sends everything about it, and offers to open it', async () => {
  const added = makeDeal({ id: 9, name: 'Lighting controls' })
  const { requests } = await openDeals({ 'POST deals': { ...added, timeline: [] } })
  await addFromHeader()
  expect(within(dialog()).getByRole('heading').textContent).toBe('Add deal')

  await userEvent.type(box('Name'), 'Lighting controls')
  await choose('Organization', 'north', /Northside Clinic/)
  await choose('Main contact', 'dana', /Dana Reyes/)
  await userEvent.type(box('Value'), '12,500')
  await typeDate(/^Close date/, '01152027')
  await press('Add deal')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(requests, 'POST')).toEqual({
    name: 'Lighting controls',
    stage: 'New',
    value: 12500,
    close_date: '2027-01-15',
    probability: 10,
    organization_id: 1,
    contact_id: 4,
  })
  const news = within(screen.getByRole('status'))
  expect(news.getByText('Added Lighting controls')).toBeTruthy()
  expect(news.getByRole('link', { name: 'Open deal' }).getAttribute('href')).toBe('/deals/9')
  await userEvent.click(news.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByText('Added Lighting controls')).toBeNull()
})

test('a deal needs a name, a value and a close date', async () => {
  const { requests } = await openDeals()
  await addFromHeader()
  await userEvent.type(box(/^Probability/), '{Backspace}{Backspace}150')
  await press('Add deal')

  expect(problemWith(box('Name'))).toBe('Enter a name')
  expect(problemWith(box('Value'))).toBe('Enter a value')
  expect(dateProblem(/^Close date/)).toBe('Choose a close date')
  expect(problemWith(box(/^Probability/))).toBe('Enter a probability from 0 to 100')
  expect(sent(requests, 'POST')).toBeUndefined()
})

test('a deal added as won closes today, as certain', async () => {
  const { requests } = await openDeals({ 'POST deals': { ...makeDeal(), timeline: [] } })
  await addFromHeader()
  expect(shownDate(/^Close date/)).toBe('mm/dd/yyyy')
  await chooseStage('Won')

  expect(box(/^Probability/).value).toBe('100')
  expect(box(/^Probability/).disabled).toBe(true)
  expect(shownDate(/^Close date\s?Actual/)).toBe('12/18/2026')

  await userEvent.type(box('Name'), 'Lighting controls')
  await userEvent.type(box('Value'), '$900')
  await press('Add deal')
  await waitFor(() =>
    expect(sent(requests, 'POST')).toMatchObject({
      stage: 'Won',
      probability: 100,
      close_date: '2026-12-18',
      value: 900,
      organization_id: null,
      contact_id: null,
    }),
  )
})

test("picking a contact fills in their organization, if there isn't one yet", async () => {
  await openDeals()
  await addFromHeader()
  await choose('Main contact', 'sam', /Sam Okafor/)
  expect(picker('Organization').value).toBe('Vantry Logistics')

  // A contact with no organization leaves it as it is.
  await userEvent.clear(picker('Organization'))
  await userEvent.tab()
  await userEvent.clear(picker('Main contact'))
  await userEvent.tab()
  await choose('Main contact', 'lee', /Lee Park/)
  expect(picker('Organization').value).toBe('')
})

test("an organization's own contacts are listed first", async () => {
  await openDeals()
  await addFromHeader()
  await choose('Organization', 'north', /Northside Clinic/)
  await userEvent.click(picker('Main contact'))
  await userEvent.keyboard('{ArrowDown}')
  const options = await screen.findAllByRole('option')
  expect(options.map((option) => option.textContent)).toEqual([
    'Dana ReyesNorthside Clinic',
    'Sam OkaforVantry Logistics',
    'Lee Park',
  ])
  // Picking someone else's contact doesn't change the organization already chosen.
  await userEvent.click(screen.getByRole('option', { name: /Sam Okafor/ }))
  expect(picker('Organization').value).toBe('Northside Clinic')
})

test('a new organization and contact can be named on the spot', async () => {
  const { requests } = await openDeals({ 'POST deals': { ...makeDeal(), timeline: [] } })
  await addFromHeader()
  await userEvent.type(box('Name'), 'Shelving')
  await choose('Organization', 'Cedar Books', "Add 'Cedar Books'")
  await choose('Main contact', 'Ari Cole', "Add 'Ari Cole'")
  await userEvent.type(box('Value'), '4000')
  await typeDate(/^Close date/, '02012027')
  await press('Add deal')
  await waitFor(() =>
    expect(sent(requests, 'POST')).toMatchObject({
      new_organization_name: 'Cedar Books',
      new_contact_name: 'Ari Cole',
    }),
  )
})

test("the server's refusal of a contact shows beside Main contact", async () => {
  await openDeals({
    'POST deals': new Reply(422, { errors: { contact_id: 'That contact no longer exists' } }),
  })
  await addFromHeader()
  await userEvent.type(box('Name'), 'Shelving')
  await choose('Main contact', 'lee', /Lee Park/)
  await userEvent.type(box('Value'), '4000')
  await typeDate(/^Close date/, '02012027')
  await press('Add deal')
  await waitFor(() =>
    expect(problemWith(picker('Main contact'))).toBe('That contact no longer exists'),
  )
})

test('a failed save says so and keeps the form open', async () => {
  await openDeals({ 'POST deals': new Reply(500) })
  await addFromHeader()
  await userEvent.type(box('Name'), 'Shelving')
  await userEvent.type(box('Value'), '4000')
  await typeDate(/^Close date/, '02012027')
  await press('Add deal')
  expect((await within(dialog()).findByRole('alert')).textContent).toContain(
    "Accountable isn't responding",
  )
  expect(box('Name').value).toBe('Shelving')
})

test('editing a deal sends only what changed', async () => {
  const deal = makeDeal({ id: 6, name: 'Lighting controls', value: 1500 })
  const { requests } = await openDeals({
    'GET deals': [deal],
    'PATCH deals/6': { ...deal, value: 2000, timeline: [] },
  })
  await press('Edit Lighting controls')
  expect(within(dialog()).getByRole('heading').textContent).toBe('Edit deal')
  expect(box('Value').value).toBe('1,500')
  expect(shownDate(/^Close date\s?Expected/)).toBe('1/8/2027')

  await userEvent.clear(box('Value'))
  await userEvent.type(box('Value'), '2000')
  await press('Save changes')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(requests, 'PATCH')).toEqual({ value: 2000 })
  // Editing isn't news, so nothing offers to open the deal.
  expect(screen.queryByRole('link', { name: 'Open deal' })).toBeNull()
})

test("changing an open deal's stage also saves the probability and close date shown", async () => {
  const deal = makeDeal({ id: 6, organization_id: 1, organization_name: 'Northside Clinic' })
  const { requests } = await openDeals({
    'GET deals': [deal],
    'PATCH deals/6': { ...deal, stage: 'Proposal', timeline: [] },
  })
  await press('Edit Lighting controls')
  expect(picker('Organization').value).toBe('Northside Clinic')
  await chooseStage('Proposal')
  expect(box(/^Probability/).value).toBe('50')
  await press('Save changes')
  await waitFor(() =>
    expect(sent(requests, 'PATCH')).toEqual({
      stage: 'Proposal',
      probability: 50,
      close_date: '2027-01-08',
    }),
  )
})

test('choosing the stage a deal already has puts back what it had', async () => {
  const deal = makeDeal({ id: 6, stage: 'Qualified', probability: 40 })
  await openDeals({ 'GET deals': [deal] })
  await press('Edit Lighting controls')
  await chooseStage('Lost')
  expect(box(/^Probability/).value).toBe('0')
  await chooseStage('Qualified')
  expect(box(/^Probability/).value).toBe('40')
  expect(shownDate(/^Close date/)).toBe('1/8/2027')
})

test('reopening a won deal asks for a new close date, from today on', async () => {
  const deal = makeDeal({ id: 6, stage: 'Won', probability: 100, close_date: '2026-12-10' })
  const { requests } = await openDeals({
    'GET deals': [deal],
    'PATCH deals/6': { ...deal, stage: 'Qualified', timeline: [] },
  })
  await press('Edit Lighting controls')
  expect(box(/^Probability/).disabled).toBe(true)
  await chooseStage('Qualified')
  expect(shownDate(/^Close date\s?New date to reopen/)).toBe('mm/dd/yyyy')
  await press('Save changes')
  expect(dateProblem(/^Close date/)).toBe('Choose a new expected close date')

  await typeDate(/^Close date/, '12172026')
  await press('Save changes')
  expect(dateProblem(/^Close date/)).toContain('Choose today or a later date')
  expect(sent(requests, 'PATCH')).toBeUndefined()

  await typeDate(/^Close date/, '01152027')
  await press('Save changes')
  await waitFor(() =>
    expect(sent(requests, 'PATCH')).toEqual({
      stage: 'Qualified',
      probability: 25,
      close_date: '2027-01-15',
    }),
  )
})

test("adding a deal from a contact's page starts it with them and their organization", async () => {
  const dana: OpenedContact = { ...contacts[1]!, deals: [], timeline: [] }
  const { requests } = renderApp('/contacts/4', {
    'GET contacts/4': dana,
    ...lists,
    'POST deals': { ...makeDeal(), timeline: [] },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Add deal here' }))
  expect(picker('Main contact').value).toBe('Dana Reyes')
  expect(picker('Organization').value).toBe('Northside Clinic')

  await userEvent.type(box('Name'), 'Shelving')
  await userEvent.type(box('Value'), '4000')
  await typeDate(/^Close date/, '02012027')
  await press('Add deal')
  await waitFor(() =>
    expect(sent(requests, 'POST')).toMatchObject({ organization_id: 1, contact_id: 4 }),
  )
})

test("adding a deal from an organization's page starts it there", async () => {
  const northside: OpenedOrganization = { ...organizations[0]!, contacts: [], deals: [] }
  renderApp('/organizations/1', { 'GET organizations/1': northside, ...lists })
  await userEvent.click(await screen.findByRole('button', { name: 'Add deal here' }))
  expect(picker('Organization').value).toBe('Northside Clinic')
  expect(picker('Main contact').value).toBe('')
})

test("adding a deal from a pipeline column starts it in that column's stage", async () => {
  renderApp('/pipeline', { 'GET deals': [makeDeal({ stage: 'Won' })], ...lists })
  await userEvent.click(await screen.findByRole('button', { name: 'Add deal in Proposal' }))
  expect(within(dialog()).getByRole('button', { name: /Stage/ }).textContent).toContain('Proposal')
  expect(box(/^Probability/).value).toBe('50')
  expect(shownDate(/^Close date\s?Expected/)).toBe('mm/dd/yyyy')
})

test('going to another screen closes the form and the news of what was added', async () => {
  const { router } = await openDeals({ 'POST deals': { ...makeDeal({ id: 9 }), timeline: [] } })
  await addFromHeader()
  await userEvent.type(box('Name'), 'Lighting controls')
  await userEvent.type(box('Value'), '100')
  await typeDate(/^Close date/, '01082027')
  await press('Add deal')
  await screen.findByText('Added Lighting controls')

  await addFromHeader()
  expect(dialog()).toBeTruthy()
  await act(() => router.navigate('/contacts'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByText('Added Lighting controls')).toBeNull()
})

test('the news of an added deal goes away by itself', async () => {
  // Timers are fake too, but keep moving, so the page still loads and takes typing.
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true })
  vi.setSystemTime(new Date('2026-12-18T10:45:00'))
  await openDeals({ 'POST deals': { ...makeDeal({ id: 9 }), timeline: [] } })
  await addFromHeader()
  await userEvent.type(box('Name'), 'Lighting controls')
  await userEvent.type(box('Value'), '100')
  await typeDate(/^Close date/, '01082027')
  await press('Add deal')
  await screen.findByText('Added Lighting controls')

  act(() => vi.advanceTimersByTime(7_000))
  expect(screen.getByText('Added Lighting controls')).toBeTruthy()
  act(() => vi.advanceTimersByTime(1_000))
  expect(screen.queryByText('Added Lighting controls')).toBeNull()
})

test('a save that changed the stage offers to undo it', async () => {
  const deal = makeDeal({ id: 6 })
  const { requests } = await openDeals({
    'GET deals': [deal],
    'PATCH deals/6': { ...deal, stage: 'Proposal', timeline: [] },
    'POST deals/6/undo-move': { ...deal, timeline: [] },
  })
  await press('Edit Lighting controls')
  await chooseStage('Proposal')
  await press('Save changes')
  expect(await screen.findByText('Moved Lighting controls to Proposal')).toBeTruthy()
  await press('Undo')
  await waitFor(() =>
    expect(requests.filter(({ method }) => method === 'POST').map(({ path }) => path)).toEqual([
      'deals/6/undo-move',
    ]),
  )
  expect(screen.queryByText('Moved Lighting controls to Proposal')).toBeNull()
})

test("a save that didn't change the stage offers no undo", async () => {
  const deal = makeDeal({ id: 6, value: 1500 })
  await openDeals({ 'GET deals': [deal], 'PATCH deals/6': { ...deal, value: 2000, timeline: [] } })
  await press('Edit Lighting controls')
  await userEvent.clear(box('Value'))
  await userEvent.type(box('Value'), '2000')
  await press('Save changes')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
})

test('the news of an added deal takes the place of a message about a stage change', async () => {
  const deal = makeDeal({ id: 6 })
  await openDeals({
    'GET deals': [deal],
    'PATCH deals/6': { ...deal, stage: 'Proposal', timeline: [] },
    'POST deals': { ...makeDeal({ id: 9, name: 'Car park' }), timeline: [] },
  })
  await press('Edit Lighting controls')
  await chooseStage('Proposal')
  await press('Save changes')
  await screen.findByText('Moved Lighting controls to Proposal')

  await addFromHeader()
  await userEvent.type(box('Name'), 'Car park')
  await userEvent.type(box('Value'), '100')
  await typeDate(/^Close date/, '01082027')
  await press('Add deal')
  await screen.findByText('Added Car park')
  expect(screen.queryByText('Moved Lighting controls to Proposal')).toBeNull()
})

test('a later save of the same deal takes away the offer to undo its stage change', async () => {
  let deal = makeDeal({ id: 6 })
  await openDeals({
    'GET deals': () => [deal],
    'PATCH deals/6': ({ body }: { body: Partial<typeof deal> }) => {
      deal = { ...deal, ...body }
      return { ...deal, timeline: [] }
    },
  })
  await press('Edit Lighting controls')
  await chooseStage('Proposal')
  await press('Save changes')
  await screen.findByText('Moved Lighting controls to Proposal')

  await press('Edit Lighting controls')
  await userEvent.clear(box('Value'))
  await userEvent.type(box('Value'), '2000')
  await press('Save changes')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.queryByText('Moved Lighting controls to Proposal')).toBeNull()
})
