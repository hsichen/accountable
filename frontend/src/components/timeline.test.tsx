import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { NOT_RESPONDING } from '../lib/api'
import { addedByDana, makeDeal } from '../lib/testing'
import type { About, Activity, OpenedContact, StageChange, TimelineEntry } from '../lib/types'
import { type Answers, Reply, renderApp } from '../test-app'

beforeEach(() => {
  // Only the clock is fixed, so that "today" and "late" stay the same. Timers still run.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T12:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

const aboutDeal: About = { kind: 'deal', id: 3, name: 'Lighting controls', organization_name: null }
const aboutContact: About = {
  kind: 'contact',
  id: 2,
  name: 'Joel Friedman',
  organization_name: null,
}

const call: Activity = {
  kind: 'activity',
  id: 4,
  type: 'Call',
  description: 'Talked through the quote',
  at: '2026-12-14T15:20',
  follow_up_date: '2026-12-16',
  next_step: 'Send the revised quote',
  done: false,
  created_by_name: 'Dana Reyes',
  about: aboutDeal,
}

const email: Activity = {
  kind: 'activity',
  id: 5,
  type: 'Email',
  description: 'Sent the brochure',
  at: '2026-12-18T10:45',
  follow_up_date: '2026-12-22',
  next_step: null,
  done: false,
  created_by_name: 'Sam Ortiz',
  about: aboutDeal,
}

const note: Activity = {
  kind: 'activity',
  id: 6,
  type: 'Note',
  description: 'Prefers email to calls',
  at: '2026-12-12T09:05',
  follow_up_date: null,
  next_step: null,
  done: false,
  created_by_name: null,
  about: aboutContact,
}

const moved: StageChange = {
  kind: 'stage',
  id: 4,
  from_stage: 'New',
  to_stage: 'Qualified',
  at: '2026-12-10T09:00',
  can_undo: false,
  about: aboutDeal,
}

const dealPage = (timeline: TimelineEntry[], answers: Answers = {}) =>
  renderApp('/deals/3', {
    'GET deals/3': { ...makeDeal({ id: 3 }), timeline },
    ...answers,
  })

const contact = (timeline: TimelineEntry[]): OpenedContact => ({
  id: 2,
  name: 'Joel Friedman',
  email: null,
  phone: null,
  job_title: null,
  status: 'Lead',
  organization_id: null,
  organization_name: null,
  activity_count: 0,
  deal_count: 0,
  ...addedByDana,
  deals: [],
  timeline,
})

const timeline = () => screen.findByRole('region', { name: 'Timeline' })
const entries = async () =>
  within(within(await timeline()).getByRole('list'))
    .getAllByRole('listitem')
    .map((entry) => entry.textContent)
const followUp = (name: RegExp) => screen.getByRole('checkbox', { name }) as HTMLInputElement
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const patches = (requests: { method: string; path: string; body: unknown }[]) =>
  requests.filter(({ method }) => method === 'PATCH').map(({ path, body }) => ({ path, body }))

test('each entry says what happened and when', async () => {
  const { unanswered } = dealPage([email, call, moved])
  expect(await entries()).toEqual([
    'Sent the brochureEmail added by Sam Ortiz, 10:45 AM todayFollow upDec 22',
    'Talked through the quoteCall added by Dana Reyes, Dec 14, 3:20 PMSend the revised quote2 days late',
    'Moved from New to QualifiedDec 10, 9:00 AM',
  ])
  expect(unanswered).toEqual([])
})

test("on a contact's page, entries about one of their deals link to the deal", async () => {
  renderApp('/contacts/2', { 'GET contacts/2': contact([call, note]) })
  const entries = within(await timeline()).getAllByRole('listitem')
  expect(entries[0]!.textContent).toContain(
    'Call added by Dana Reyes, Dec 14, 3:20 PM on Lighting controls',
  )
  expect(within(entries[0]!).getByRole('link', { name: 'Lighting controls' })).toHaveProperty(
    'pathname',
    '/deals/3',
  )
  expect(entries[1]!.textContent).toContain('Note added by Sample data, Dec 12, 9:05 AM')
  expect(within(entries[1]!).queryByRole('link')).toBeNull()
})

test("on a deal's page, entries don't link to the deal they're on", async () => {
  dealPage([call])
  expect(within(await timeline()).queryByRole('link')).toBeNull()
})

test('with nothing yet, it says what goes here', async () => {
  dealPage([])
  expect(
    within(await timeline()).getByText(
      'Nothing has happened yet. Calls, emails and notes go here.',
    ),
  ).toBeTruthy()
})

test('a follow-up that is done shows its date, not how late it is', async () => {
  dealPage([{ ...call, done: true }])
  await timeline()
  const box = followUp(/Send the revised quote/)
  expect(box.checked).toBe(true)
  expect(box.closest('label')!.textContent).toBe('Send the revised quoteDec 16')
})

test('ticking a follow-up shows at once, saves it and refreshes the page', async () => {
  let saved = false
  let answer = () => {}
  const { requests } = dealPage([], {
    'GET deals/3': () => ({ ...makeDeal({ id: 3 }), timeline: [{ ...call, done: saved }] }),
    'PATCH activities/4': () =>
      new Promise<undefined>((resolve) => {
        answer = () => {
          saved = true
          resolve(undefined)
        }
      }),
  })
  await timeline()
  await userEvent.click(followUp(/Send the revised quote/))
  expect(followUp(/Send the revised quote/).checked).toBe(true)
  expect(patches(requests)).toEqual([{ path: 'activities/4', body: { done: true } }])

  answer()
  await waitFor(() => expect(requests.filter(({ path }) => path === 'deals/3')).toHaveLength(2))
  expect(followUp(/Send the revised quote/).checked).toBe(true)
})

test('a saved tick stays ticked while the page refreshes', async () => {
  // Notes each time a box is ticked or unticked, so one that comes undone for a moment is seen.
  // React keeps the setter it finds when a box appears, so this has to come before the page.
  const checked = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')!
  const shown: boolean[] = []
  vi.spyOn(HTMLInputElement.prototype, 'checked', 'set').mockImplementation(function (
    this: HTMLInputElement,
    value: boolean,
  ) {
    if (this.type === 'checkbox') shown.push(value)
    checked.set!.call(this, value)
  })
  let saved = false
  const { requests } = dealPage([], {
    'GET deals/3': () => ({ ...makeDeal({ id: 3 }), timeline: [{ ...call, done: saved }] }),
    'PATCH activities/4': () => {
      saved = true
      return undefined
    },
  })
  await timeline()
  shown.length = 0
  await userEvent.click(followUp(/Send the revised quote/))
  await waitFor(() => expect(requests.filter(({ path }) => path === 'deals/3')).toHaveLength(2))
  await new Promise((resolve) => setTimeout(resolve, 50))
  vi.restoreAllMocks()
  expect(shown).not.toContain(false)
  expect(followUp(/Send the revised quote/).checked).toBe(true)
})

test('a tick that fails says so, and the box goes back', async () => {
  let up = false
  dealPage([call], { 'PATCH activities/4': () => (up ? {} : new Reply(500)) })
  await timeline()
  await userEvent.click(followUp(/Send the revised quote/))
  expect((await screen.findByRole('alert')).textContent).toContain(NOT_RESPONDING)
  await waitFor(() => expect(followUp(/Send the revised quote/).checked).toBe(false))

  // Trying again clears the problem.
  up = true
  await userEvent.click(followUp(/Send the revised quote/))
  expect(screen.queryByRole('alert')).toBeNull()
})

test('ticking and unticking quickly saves both, one after the other, and ends up as shown', async () => {
  const answers: (() => void)[] = []
  const { requests } = dealPage([call], {
    'PATCH activities/4': () =>
      new Promise<undefined>((resolve) => answers.push(() => resolve(undefined))),
  })
  await timeline()
  await userEvent.click(followUp(/Send the revised quote/))
  await userEvent.click(followUp(/Send the revised quote/))
  expect(followUp(/Send the revised quote/).checked).toBe(false)
  // The second waits for the first.
  expect(patches(requests)).toHaveLength(1)

  answers[0]!()
  await waitFor(() => expect(patches(requests)).toHaveLength(2))
  expect(patches(requests).map(({ body }) => body)).toEqual([{ done: true }, { done: false }])
  answers[1]!()
  await waitFor(() =>
    expect(requests.filter(({ path }) => path === 'deals/3').length).toBeGreaterThan(1),
  )
  expect(followUp(/Send the revised quote/).checked).toBe(false)
})

test('an entry can be edited', async () => {
  const { requests } = dealPage([call], { 'PATCH activities/4': {} })
  await timeline()
  await press('Edit call: Talked through the quote')
  const dialog = screen.getByRole('dialog', { name: 'Edit call' })
  const description = within(dialog).getByRole('textbox', { name: 'Description' })
  expect(document.activeElement).toBe(description)
  await userEvent.clear(description)
  await userEvent.type(description, 'Talked through the new quote')
  await press('Save changes')
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit call' })).toBeNull())
  expect(patches(requests)).toEqual([
    {
      path: 'activities/4',
      body: {
        type: 'Call',
        description: 'Talked through the new quote',
        happened_at: '2026-12-14T15:20',
        follow_up_date: '2026-12-16',
        next_step: 'Send the revised quote',
        done: false,
      },
    },
  ])
})

test('an entry can be deleted, and the page refreshes without it', async () => {
  let deleted = false
  const { requests } = dealPage([], {
    'GET deals/3': () => ({ ...makeDeal({ id: 3 }), timeline: deleted ? [moved] : [call, moved] }),
    'DELETE activities/4': () => {
      deleted = true
    },
  })
  await timeline()
  await press('Delete call: Talked through the quote')
  expect(screen.getByRole('alertdialog', { name: 'Delete this call?' })).toBeTruthy()
  await press('Delete call')
  await waitFor(() => expect(screen.queryByText('Talked through the quote')).toBeNull())
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(requests.some(({ method, path }) => method === 'DELETE' && path === 'activities/4')).toBe(
    true,
  )
  expect(await entries()).toEqual(['Moved from New to QualifiedDec 10, 9:00 AM'])
})

test('logging an activity saves it about this record, then empties the form', async () => {
  const { requests } = dealPage([], { 'POST activities': { id: 7 } })
  const form = within(await screen.findByRole('form', { name: 'Log an activity' }))
  const description = form.getByRole('textbox', { name: 'Description' }) as HTMLTextAreaElement
  await userEvent.type(description, 'Left a voicemail')
  await press('Log call')
  await waitFor(() => expect(description.value).toBe(''))
  expect(requests.find(({ method }) => method === 'POST')?.body).toEqual({
    type: 'Call',
    description: 'Left a voicemail',
    happened_at: '2026-12-18T12:00',
    follow_up_date: null,
    next_step: null,
    done: false,
    deal_id: 3,
  })
})

test('only the stage change that can be undone has Undo, and pressing it undoes it', async () => {
  const newest: StageChange = {
    ...moved,
    id: 8,
    from_stage: 'Qualified',
    to_stage: 'Proposal',
    can_undo: true,
  }
  let undone = false
  const { requests } = dealPage([], {
    'GET deals/3': () => ({ ...makeDeal({ id: 3 }), timeline: undone ? [moved] : [newest, moved] }),
    'POST deals/3/undo-move': () => {
      undone = true
      return { ...makeDeal({ id: 3 }), timeline: [moved] }
    },
  })
  const undo = await screen.findByRole('button', {
    name: 'Undo the move from Qualified to Proposal',
  })
  expect(screen.getAllByRole('button', { name: /^Undo/ })).toEqual([undo])

  await userEvent.click(undo)
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Undo/ })).toBeNull())
  expect(await entries()).toEqual(['Moved from New to QualifiedDec 10, 9:00 AM'])
  expect(requests.filter(({ method }) => method === 'POST').map(({ path }) => path)).toEqual([
    'deals/3/undo-move',
  ])
  // The button pressed has gone, so the focus goes to the stage the deal went back to.
  const stages = screen.getByRole('group', { name: 'Stage' })
  expect(document.activeElement).toBe(within(stages).getByRole('button', { name: 'New' }))
})

test('an undo that is refused says why in the timeline', async () => {
  const refused = "This deal has changed since it was moved, so the move can't be undone"
  dealPage([{ ...moved, can_undo: true }], {
    'POST deals/3/undo-move': new Reply(422, { errors: { stage: refused } }),
  })
  await userEvent.click(await screen.findByRole('button', { name: /^Undo the move/ }))
  const problem = await within(await timeline()).findByRole('alert')
  expect(problem.textContent).toContain(refused)
})

test('a double click on Undo sends one undo', async () => {
  let answer = () => {}
  const { requests } = dealPage([{ ...moved, can_undo: true }], {
    'POST deals/3/undo-move': () =>
      new Promise((resolve) => (answer = () => resolve({ ...makeDeal({ id: 3 }), timeline: [] }))),
  })
  await userEvent.dblClick(await screen.findByRole('button', { name: /^Undo the move/ }))
  const posts = () => requests.filter(({ method }) => method === 'POST')
  expect(posts()).toHaveLength(1)
  answer()
  await waitFor(() => expect(requests.filter(({ path }) => path === 'deals/3')).toHaveLength(2))
  expect(posts()).toHaveLength(1)
  expect(within(await timeline()).queryByRole('alert')).toBeNull()
})
