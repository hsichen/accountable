import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Dashboard, TimelineEntry } from '../../lib/types'
import { renderApp } from '../../test-app'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T10:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

/** A dashboard with nothing on it but recent activity. */
const dashboard = (recent: TimelineEntry[]): Dashboard => ({
  open_pipeline: 0,
  expected_revenue: 0,
  months: [],
  funnel: [],
  follow_ups: [],
  recent,
})

const panel = () => screen.getByRole('region', { name: 'Recent activity' })
const lines = () =>
  within(panel())
    .queryAllByRole('listitem')
    .map((line) => line.textContent)

test('each entry says what happened, to whom, and when, and links to them', async () => {
  renderApp('/', {
    'GET dashboard': dashboard([
      {
        kind: 'stage',
        id: 7,
        from_stage: 'Proposal',
        to_stage: 'Negotiation',
        at: '2026-12-18T09:05',
        can_undo: false,
        about: { kind: 'deal', id: 4, name: 'Brewhouse', organization_name: 'Copperline Brewing' },
      },
      {
        kind: 'activity',
        id: 7,
        type: 'Call',
        description: 'Talked through the quote',
        at: '2026-12-18T14:30',
        follow_up_date: null,
        next_step: null,
        done: false,
        created_by_name: 'Dana Reyes',
        about: { kind: 'contact', id: 9, name: 'Joel Friedman', organization_name: null },
      },
      {
        kind: 'activity',
        id: 8,
        type: 'Note',
        description: 'Wants sealed fixtures',
        at: '2026-12-14T11:00',
        follow_up_date: null,
        next_step: null,
        done: false,
        created_by_name: null,
        about: { kind: 'deal', id: 4, name: 'Brewhouse', organization_name: 'Copperline Brewing' },
      },
    ]),
  })
  await screen.findByRole('region', { name: 'Recent activity' })
  expect(lines()).toEqual([
    'Moved from Proposal to NegotiationBrewhouse, Copperline Brewing9:05 AM today',
    'Talked through the quoteCall with Joel Friedman, added by Dana Reyes2:30 PM today',
    'Wants sealed fixturesNote about Brewhouse, Copperline Brewing, added by Sample dataDec 14',
  ])
  expect(
    within(panel())
      .getAllByRole('link')
      .map((link) => link.getAttribute('href')),
  ).toEqual(['/deals/4', '/contacts/9', '/deals/4'])
})

test('with nothing yet, it says what will go there', async () => {
  renderApp('/', { 'GET dashboard': dashboard([]) })
  await screen.findByRole('region', { name: 'Recent activity' })
  expect(within(panel()).getByText('Calls, emails, notes and stage changes go here.')).toBeTruthy()
  expect(lines()).toEqual([])
})
