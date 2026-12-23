import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { Dashboard, FollowUp } from '../../lib/types'
import { Reply, renderApp } from '../../test-app'
import { withTicked } from './follow-ups'

const followUp = (activity_id: number, due: string): FollowUp => ({
  activity_id,
  due,
  text: 'Call back',
  about: { kind: 'contact', id: 1, name: 'Joel Friedman', organization_name: null },
})
const [a, b, c] = [followUp(1, '2026-12-14'), followUp(3, '2026-12-16'), followUp(2, '2026-12-16')]

test('a ticked follow-up stays where it was after the list refreshes without it', () => {
  expect(withTicked([a!, b!], [c!])).toEqual([a, c, b])
})

test('one that is still listed appears once', () => {
  expect(withTicked([a!, c!, b!], [c!])).toEqual([a, c, b])
})

describe('on the dashboard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-18T10:00'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const sendQuote: FollowUp = {
    activity_id: 11,
    text: 'Send the revised quote',
    due: '2026-12-15',
    about: { kind: 'deal', id: 4, name: 'Brewhouse', organization_name: 'Copperline Brewing' },
  }
  const callBack: FollowUp = {
    activity_id: 12,
    text: 'Call about the site visit',
    due: '2026-12-18',
    about: { kind: 'contact', id: 9, name: 'Joel Friedman', organization_name: null },
  }
  const askForPlans: FollowUp = {
    activity_id: 13,
    text: 'Ask for the floor plans',
    due: '2027-01-05',
    about: { kind: 'contact', id: 2, name: 'Ada Reyes', organization_name: 'Halden Architects' },
  }

  /** A dashboard with nothing on it but follow-ups. */
  const dashboard = (follow_ups: FollowUp[]): Dashboard => ({
    open_pipeline: 0,
    expected_revenue: 0,
    months: [],
    funnel: [],
    follow_ups,
    recent: [],
  })

  const panel = () => screen.getByRole('region', { name: 'Follow-ups' })
  const lines = () =>
    within(panel())
      .queryAllByRole('listitem')
      .map((line) => line.textContent)
  const box = (text: string) => within(panel()).getByRole('checkbox', { name: `Done: ${text}` })

  test('each says what to do, about whom, and when it is due', async () => {
    renderApp('/', { 'GET dashboard': dashboard([sendQuote, callBack, askForPlans]) })
    await screen.findByRole('region', { name: 'Follow-ups' })
    expect(lines()).toEqual([
      'Send the revised quoteBrewhouse, Copperline Brewing3 days late',
      'Call about the site visitJoel FriedmanToday',
      'Ask for the floor plansAda Reyes, Halden ArchitectsJan 5',
    ])
    const links = within(panel()).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/deals/4',
      '/contacts/9',
      '/contacts/2',
    ])
  })

  test('with none, it says how to add one', async () => {
    renderApp('/', { 'GET dashboard': dashboard([]) })
    await screen.findByRole('region', { name: 'Follow-ups' })
    expect(within(panel()).getByText(/^Nothing to follow up/)).toBeTruthy()
    expect(lines()).toEqual([])
  })

  test('a ticked one is saved as done, and stays in place until it is unticked', async () => {
    let listed = [sendQuote, callBack]
    const { requests } = renderApp('/', {
      'GET dashboard': () => dashboard(listed),
      'PATCH activities/11': ({ body }: { body: { done: boolean } }) => {
        listed = body.done ? [callBack] : [sendQuote, callBack]
        return {}
      },
    })
    await screen.findByRole('region', { name: 'Follow-ups' })

    await userEvent.click(box('Send the revised quote'))
    await waitFor(() => expect(requests.filter(({ path }) => path === 'dashboard')).toHaveLength(2))
    expect(box('Send the revised quote').matches(':checked')).toBe(true)
    // Done, it shows its date rather than how late it is.
    expect(lines()).toEqual([
      'Send the revised quoteBrewhouse, Copperline BrewingDec 15',
      'Call about the site visitJoel FriedmanToday',
    ])

    await userEvent.click(box('Send the revised quote'))
    await waitFor(() => expect(requests.filter(({ path }) => path === 'dashboard')).toHaveLength(3))
    expect(box('Send the revised quote').matches(':checked')).toBe(false)
    expect(lines()[0]).toBe('Send the revised quoteBrewhouse, Copperline Brewing3 days late')
    expect(requests.filter(({ method }) => method === 'PATCH').map(({ body }) => body)).toEqual([
      { done: true },
      { done: false },
    ])
  })

  test('one that fails to save is unticked again, and says why', async () => {
    renderApp('/', {
      'GET dashboard': dashboard([sendQuote]),
      'PATCH activities/11': new Reply(500),
    })
    await screen.findByRole('region', { name: 'Follow-ups' })
    await userEvent.click(box('Send the revised quote'))
    expect((await within(panel()).findByRole('alert')).textContent).toBe(
      "Accountable isn't responding. Check your internet connection, then try again",
    )
    expect(box('Send the revised quote').matches(':checked')).toBe(false)
  })

  test('only the first seven show until all are asked for', async () => {
    const many = Array.from({ length: 9 }, (_, place) => ({
      ...callBack,
      activity_id: place + 1,
      text: `Follow-up ${place + 1}`,
    }))
    renderApp('/', { 'GET dashboard': dashboard(many) })
    await screen.findByRole('region', { name: 'Follow-ups' })
    expect(lines()).toHaveLength(7)

    const more = within(panel()).getByRole('button', { name: 'Show all 9' })
    expect(more.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(more)
    expect(lines()).toHaveLength(9)
    expect(lines()[8]).toContain('Follow-up 9')

    const fewer = within(panel()).getByRole('button', { name: 'Show the first 7' })
    expect(fewer.getAttribute('aria-expanded')).toBe('true')
    await userEvent.click(fewer)
    expect(lines()).toHaveLength(7)
  })
})
