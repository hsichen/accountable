import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { makeDeal } from '../lib/testing'
import type { Deal } from '../lib/types'
import { Reply, renderApp } from '../test-app'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T10:45:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

const dialog = () => screen.getByRole('dialog')
const dateBox = () => within(dialog()).getByRole('group', { name: /^Close date/ })
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const problem = () =>
  (
    within(dateBox()).getByRole('spinbutton', { name: /year/ }).getAttribute('aria-describedby') ??
    ''
  )
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join('')

async function typeDate(typed: string) {
  await userEvent.click(within(dateBox()).getByRole('spinbutton', { name: /month/ }))
  await userEvent.keyboard(typed)
}

async function openDeal(deal: Deal, answers: Record<string, unknown> = {}) {
  const app = renderApp(`/deals/${deal.id}`, {
    [`GET deals/${deal.id}`]: { ...deal, timeline: [] },
    ...answers,
  })
  const stages = await screen.findByRole('group', { name: 'Stage' })
  return { ...app, stages }
}

const won = makeDeal({ id: 6, name: 'Lighting controls', stage: 'Won', close_date: '2026-12-10' })

test('moving a won deal back to an open stage asks when it will close now', async () => {
  const { stages, requests } = await openDeal(won, {
    'PATCH deals/6': { ...won, stage: 'Proposal', timeline: [] },
  })
  await userEvent.click(within(stages).getByRole('button', { name: 'Proposal' }))
  expect(within(dialog()).getByRole('heading').textContent).toBe('Reopen Lighting controls')
  expect(within(dialog()).getByText(/It was won on Dec 10\./)).toBeTruthy()

  await typeDate('01152027')
  await press('Reopen deal')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'PATCH')).toEqual({
    method: 'PATCH',
    path: 'deals/6',
    body: { stage: 'Proposal', close_date: '2027-01-15' },
  })
})

test('the new close date must be given, and not be in the past', async () => {
  const lost = makeDeal({ id: 6, stage: 'Lost', close_date: '2026-11-02' })
  const { stages, requests } = await openDeal(lost)
  await userEvent.click(within(stages).getByRole('button', { name: 'New' }))
  expect(within(dialog()).getByText(/It was lost on Nov 2\./)).toBeTruthy()

  await press('Reopen deal')
  expect(problem()).toBe('Choose a new expected close date')

  await typeDate('12172026')
  await press('Reopen deal')
  expect(problem()).toContain('Choose today or a later date')
  expect(requests.some(({ method }) => method === 'PATCH')).toBe(false)
})

test('today will do as the new close date', async () => {
  const { stages, requests } = await openDeal(won, {
    'PATCH deals/6': { ...won, stage: 'New', timeline: [] },
  })
  await userEvent.click(within(stages).getByRole('button', { name: 'New' }))
  await typeDate('12182026{Enter}')
  await waitFor(() =>
    expect(requests.find(({ method }) => method === 'PATCH')?.body).toEqual({
      stage: 'New',
      close_date: '2026-12-18',
    }),
  )
})

test('if saving fails, the dialog stays open and says why', async () => {
  const { stages } = await openDeal(won, {
    'PATCH deals/6': new Reply(422, { errors: { close_date: 'Choose today or a later date' } }),
  })
  await userEvent.click(within(stages).getByRole('button', { name: 'Qualified' }))
  await typeDate('01152027')
  await press('Reopen deal')
  await waitFor(() => expect(problem()).toContain('Choose today or a later date'))
  expect(dialog()).toBeTruthy()
})

test('cancelling leaves the deal as it was', async () => {
  const { stages, requests } = await openDeal(won)
  await userEvent.click(within(stages).getByRole('button', { name: 'Qualified' }))
  await press('Cancel')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(within(stages).getByRole('button', { name: 'Won' }).getAttribute('aria-pressed')).toBe(
    'true',
  )
  expect(requests.some(({ method }) => method === 'PATCH')).toBe(false)
})
