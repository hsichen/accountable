import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addedByDana, makeDeal } from '../lib/testing'
import type { Activity, OpenedContact } from '../lib/types'
import { Reply, renderApp } from '../test-app'

beforeEach(() => {
  // A Friday morning. Only the clock is fake, so typing and clicking still work.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T10:45:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

const deal = makeDeal({ id: 6, name: 'Lighting controls' })

const activity = (fields: Partial<Activity>): Activity => ({
  kind: 'activity',
  id: 11,
  type: 'Call',
  description: 'Left a voicemail',
  at: '2026-12-17T09:30',
  follow_up_date: null,
  next_step: null,
  done: false,
  about: { kind: 'deal', id: 6, name: 'Lighting controls', organization_name: null },
  created_by_name: 'Dana Reyes',
  ...fields,
})

const logForm = () => screen.getByRole('form', { name: 'Log an activity' })
const dialog = () => screen.getByRole('dialog')
const box = (scope: HTMLElement, name: string) =>
  within(scope).getByRole('textbox', { name }) as HTMLInputElement
const dateBox = (scope: HTMLElement, name: RegExp) => within(scope).getByRole('group', { name })
const shown = (scope: HTMLElement, name: RegExp) =>
  within(dateBox(scope, name))
    .getAllByRole('spinbutton')
    .map((part) => part.textContent)
    .join(' ')
const problemWith = (field: HTMLElement) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join('')
const sent = (requests: { method: string; body: unknown }[], method: string) =>
  requests.find((request) => request.method === method)?.body

async function typeDate(scope: HTMLElement, name: RegExp, part: string, typed: string) {
  await userEvent.click(
    within(dateBox(scope, name)).getByRole('spinbutton', { name: new RegExp(part) }),
  )
  await userEvent.keyboard(typed)
}

async function openDeal(timeline: Activity[] = [], answers: Record<string, unknown> = {}) {
  const app = renderApp('/deals/6', { 'GET deals/6': { ...deal, timeline }, ...answers })
  await screen.findByRole('form', { name: 'Log an activity' })
  return app
}

test('logging a call sends what happened, and when, and empties the form', async () => {
  const { requests } = await openDeal([], { 'POST activities': activity({}) })
  expect(shown(logForm(), /^When/)).toBe('12 18 2026 10 45 AM')

  await userEvent.type(box(logForm(), 'Description'), 'Left a voicemail')
  await userEvent.click(within(logForm()).getByRole('button', { name: 'Log call' }))

  await waitFor(() => expect(box(logForm(), 'Description').value).toBe(''))
  expect(sent(requests, 'POST')).toEqual({
    type: 'Call',
    description: 'Left a voicemail',
    happened_at: '2026-12-18T10:45',
    follow_up_date: null,
    next_step: null,
    done: false,
    deal_id: 6,
  })
  expect(requests.at(-1)).toMatchObject({ method: 'GET', path: 'deals/6' })
})

test('an email with a follow-up sends the date and the next step', async () => {
  const { requests } = await openDeal([], { 'POST activities': activity({}) })
  await userEvent.click(within(logForm()).getByRole('radio', { name: /Email/ }))
  await userEvent.type(box(logForm(), 'Description'), 'Sent the quote')
  expect(within(logForm()).queryByRole('textbox', { name: 'Next step' })).toBeNull()

  await typeDate(logForm(), /^Follow-up date/, 'month', '12222026')
  await userEvent.type(box(logForm(), 'Next step'), 'Ask if it arrived')
  await userEvent.click(within(logForm()).getByRole('button', { name: 'Log email' }))

  await waitFor(() =>
    expect(sent(requests, 'POST')).toEqual({
      type: 'Email',
      description: 'Sent the quote',
      happened_at: '2026-12-18T10:45',
      follow_up_date: '2026-12-22',
      next_step: 'Ask if it arrived',
      done: false,
      deal_id: 6,
    }),
  )
})

test("an activity needs a description, and can't have happened in the future", async () => {
  const { requests } = await openDeal()
  await typeDate(logForm(), /^When/, 'day', '19')
  await userEvent.click(within(logForm()).getByRole('button', { name: 'Log call' }))

  expect(problemWith(box(logForm(), 'Description'))).toBe('Enter a description')
  const year = within(dateBox(logForm(), /^When/)).getByRole('spinbutton', { name: /year/ })
  expect(problemWith(year)).toContain("This can't be in the future")
  expect(sent(requests, 'POST')).toBeUndefined()
})

test('a failed save says so, and keeps what was typed', async () => {
  await openDeal([], { 'POST activities': new Reply(500) })
  await userEvent.type(box(logForm(), 'Description'), 'Left a voicemail')
  await userEvent.click(within(logForm()).getByRole('button', { name: 'Log call' }))
  expect((await within(logForm()).findByRole('alert')).textContent).toContain(
    "Accountable isn't responding",
  )
  expect(box(logForm(), 'Description').value).toBe('Left a voicemail')
})

test('"when" keeps up with the clock until something is typed', async () => {
  await openDeal()
  vi.setSystemTime(new Date('2026-12-18T11:05:00'))
  await userEvent.click(box(logForm(), 'Description'))
  expect(shown(logForm(), /^When/)).toBe('12 18 2026 11 05 AM')

  await userEvent.keyboard('Met at the site')
  vi.setSystemTime(new Date('2026-12-18T11:30:00'))
  await userEvent.click(box(logForm(), 'Description'))
  expect(shown(logForm(), /^When/)).toBe('12 18 2026 11 05 AM')
})

test("logging on a contact's page logs it about them", async () => {
  const dana: OpenedContact = {
    id: 4,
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
    deals: [],
    timeline: [],
  }
  const { requests } = renderApp('/contacts/4', {
    'GET contacts/4': dana,
    'POST activities': activity({}),
  })
  await userEvent.type(await screen.findByRole('textbox', { name: 'Description' }), 'Intro')
  await userEvent.click(screen.getByRole('button', { name: 'Log call' }))
  await waitFor(() => expect(sent(requests, 'POST')).toMatchObject({ contact_id: 4 }))
  expect(sent(requests, 'POST')).not.toHaveProperty('deal_id')
})

test('editing an activity starts from it as it is, and saves the changes', async () => {
  const call = activity({ follow_up_date: '2026-12-22', next_step: 'Call back' })
  const { requests } = await openDeal([call], { 'PATCH activities/11': call })
  await userEvent.click(screen.getByRole('button', { name: 'Edit call: Left a voicemail' }))
  expect(within(dialog()).getByRole('heading').textContent).toBe('Edit call')
  expect(box(dialog(), 'Description').value).toBe('Left a voicemail')
  expect(shown(dialog(), /^When/)).toBe('12 17 2026 9 30 AM')
  expect(box(dialog(), 'Next step').value).toBe('Call back')
  const done = within(dialog()).getByRole('checkbox', { name: 'Follow-up is done' })
  expect((done as HTMLInputElement).checked).toBe(false)

  await userEvent.click(within(dialog()).getByRole('radio', { name: /Note/ }))
  await userEvent.click(done)
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'PATCH')).toEqual({
    method: 'PATCH',
    path: 'activities/11',
    body: {
      type: 'Note',
      description: 'Left a voicemail',
      happened_at: '2026-12-17T09:30',
      follow_up_date: '2026-12-22',
      next_step: 'Call back',
      done: true,
    },
  })
})

test('taking away the follow-up takes its next step and tick with it', async () => {
  const call = activity({ follow_up_date: '2026-12-22', next_step: 'Call back', done: true })
  const { requests } = await openDeal([call], { 'PATCH activities/11': call })
  await userEvent.click(screen.getByRole('button', { name: 'Edit call: Left a voicemail' }))
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Clear follow-up date' }))
  expect(within(dialog()).queryByRole('textbox', { name: 'Next step' })).toBeNull()
  expect(within(dialog()).queryByRole('checkbox')).toBeNull()

  await userEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }))
  await waitFor(() =>
    expect(sent(requests, 'PATCH')).toMatchObject({
      follow_up_date: null,
      next_step: null,
      done: false,
    }),
  )
})

test('an activity with no follow-up edits with an empty follow-up date', async () => {
  await openDeal([activity({ type: 'Email', description: 'Sent the quote' })])
  await userEvent.click(screen.getByRole('button', { name: 'Edit email: Sent the quote' }))
  expect(within(dialog()).getByRole('heading').textContent).toBe('Edit email')
  expect(shown(dialog(), /^Follow-up date/)).toBe('mm dd yyyy')
  expect(within(dialog()).queryByRole('checkbox')).toBeNull()

  await userEvent.clear(box(dialog(), 'Description'))
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }))
  expect(problemWith(box(dialog(), 'Description'))).toBe('Enter a description')
  expect(dialog()).toBeTruthy()
})
