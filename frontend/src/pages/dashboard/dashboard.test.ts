import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Dashboard, FunnelStep, Month } from '../../lib/types'
import { renderApp } from '../../test-app'

// jsdom has no layout, so every box is 600 by 240, and nothing ever resizes.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T10:00'))
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(240)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  vi.useRealTimers()
})

/** The last 12 months, with what was won in the last two. */
const months = (november: Omit<Month, 'month'>, december: Omit<Month, 'month'>): Month[] => [
  ...Array.from({ length: 10 }, (_, place) => ({
    month: `2026-${String(place + 1).padStart(2, '0')}`,
    revenue: 0,
    deals: 0,
  })),
  { month: '2026-11', ...november },
  { month: '2026-12', ...december },
]

const funnel: FunnelStep[] = [
  { stage: 'New', value: 500_000, deals: 40, open: 50_000, lost: 100_000 },
  { stage: 'Qualified', value: 350_000, deals: 30, open: 60_000, lost: 40_000 },
  { stage: 'Proposal', value: 250_000, deals: 20, open: 40_000, lost: 30_000 },
  { stage: 'Negotiation', value: 180_000, deals: 15, open: 30_000, lost: 20_000 },
  { stage: 'Won', value: 130_000, deals: 12, open: 0, lost: 0 },
]

const dashboard: Dashboard = {
  open_pipeline: 1_270_200,
  expected_revenue: 412_000,
  months: months({ revenue: 93_500, deals: 3 }, { revenue: 41_200, deals: 1 }),
  funnel,
  follow_ups: [],
  recent: [],
}

/** Nothing added or won in the last 12 months. */
const quiet: Dashboard = {
  ...dashboard,
  months: months({ revenue: 0, deals: 0 }, { revenue: 0, deals: 0 }),
  funnel: funnel.map((step) => ({ ...step, value: 0, deals: 0, open: 0, lost: 0 })),
}

const region = (name: string) => screen.getByRole('region', { name })
const stream = () => within(region('Where our deals go')).getByRole('application')
/** What's said about the part of the funnel that's pointed at, if anything. */
const tip = () => within(region('Where our deals go')).getByRole('status').textContent

async function tabTo(element: Element) {
  while (document.activeElement !== element) await userEvent.tab()
}

test('it shows the headline figures, the funnel and what was won each month', async () => {
  renderApp('/', { 'GET dashboard': dashboard })
  await screen.findByRole('heading', { name: 'Where our deals go' })

  expect(screen.getByText('Open pipeline').nextElementSibling!.textContent).toBe('$1,270,200')
  expect(screen.getByText('Expected revenue').nextElementSibling!.textContent).toBe('$412,000')

  // The funnel is a picture, with its figures in a table for anyone who can't see it.
  const figures = within(region('Where our deals go')).getByRole('table', { name: 'Sales funnel' })
  expect(
    within(figures)
      .getAllByRole('row')
      .map((row) => row.textContent),
  ).toEqual([
    'StageReachedDealsStill openLost',
    'New$500,00040$50,000$100,000',
    'Qualified$350,00030$60,000$40,000',
    'Proposal$250,00020$40,000$30,000',
    'Negotiation$180,00015$30,000$20,000',
    'Won$130,00012$0$0',
  ])
  expect(stream().getAttribute('aria-label')).toBe(
    'Sales funnel. Use the arrow keys to hear each amount',
  )
  expect(within(stream()).getByText('Negotiation')).toBeTruthy()
  expect(within(stream()).getByText('$130K')).toBeTruthy()
  expect(
    within(stream())
      .getAllByText(/still open|lost/)
      .map((label) => label.textContent),
  ).toEqual([
    '$50K still open',
    '$100K lost',
    '$60K still open',
    '$40K lost',
    '$40K still open',
    '$30K lost',
    '$30K still open',
    '$20K lost',
  ])

  // The line names November, the best month, and December, this one.
  const revenue = region('Revenue won each month')
  expect(within(revenue).getByText('$94K')).toBeTruthy()
  expect(within(revenue).getByText('$41K')).toBeTruthy()
  // Each bar has its number of deals on top.
  const deals = region('Deals won each month')
  expect(within(deals).getByText('3')).toBeTruthy()
  expect(within(deals).getByText('1')).toBeTruthy()
})

test('with nothing added or won in the last 12 months, it offers to add a deal', async () => {
  renderApp('/', { 'GET dashboard': quiet, 'GET organizations': [], 'GET contacts': [] })
  await screen.findByRole('heading', { name: 'Where our deals go' })

  const funnelPanel = region('Where our deals go')
  expect(
    within(funnelPanel).getByText('No deals have been added in the last 12 months.'),
  ).toBeTruthy()
  expect(within(funnelPanel).queryByRole('application')).toBeNull()
  for (const chart of ['Revenue won each month', 'Deals won each month']) {
    expect(within(region(chart)).getByText('No deals won in the last 12 months.')).toBeTruthy()
  }

  await userEvent.click(within(funnelPanel).getByRole('button', { name: 'Add deal' }))
  expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeTruthy()
})

test('by keyboard, the arrow keys go through the amounts in the funnel', async () => {
  renderApp('/', { 'GET dashboard': dashboard })
  await screen.findByRole('heading', { name: 'Where our deals go' })

  await tabTo(stream())
  expect(tip()).toBe('$350,000 went on to Qualified')
  await userEvent.keyboard('{ArrowRight}')
  expect(tip()).toBe('$100,000 lost from New')
  await userEvent.keyboard('{ArrowDown}')
  expect(tip()).toBe('$500,000 reached New, from 40 deals')
  await userEvent.keyboard('{ArrowRight}')
  expect(tip()).toBe('$50,000 still open in New')
  await userEvent.keyboard('{ArrowUp}{ArrowLeft}')
  expect(tip()).toBe('$100,000 lost from New')
  // Other keys leave it as it is.
  await userEvent.keyboard('a')
  expect(tip()).toBe('$100,000 lost from New')
  await userEvent.keyboard('{Escape}')
  expect(tip()).toBe('')

  await userEvent.keyboard('{ArrowRight}')
  expect(tip()).toBe('$350,000 went on to Qualified')
  await userEvent.tab()
  expect(tip()).toBe('')
})

test('pointing at part of the funnel says what it is', async () => {
  renderApp('/', { 'GET dashboard': dashboard })
  await screen.findByRole('heading', { name: 'Where our deals go' })
  // The shapes have no names of their own, so they're found by what they show.
  const shape = (id: string) =>
    stream().querySelector(`[data-mark="${id}"] path, [data-mark="${id}"] rect`)!

  await userEvent.pointer({
    target: shape('Qualified lost'),
    coords: { clientX: 230, clientY: 300 },
  })
  expect(tip()).toBe('$40,000 lost from Qualified')
  // Near the right-hand edge too.
  await userEvent.pointer({ target: shape('Won'), coords: { clientX: 560, clientY: 190 } })
  expect(tip()).toBe('$130,000 reached Won, from 12 deals')
  await userEvent.pointer({ target: within(stream()).getByText('Proposal') })
  expect(tip()).toBe('')

  await userEvent.pointer({
    target: shape('Negotiation open'),
    coords: { clientX: 500, clientY: 60 },
  })
  expect(tip()).toBe('$30,000 still open in Negotiation')
  await userEvent.unhover(stream())
  expect(tip()).toBe('')
})

test('a funnel where nothing went past the first stage shows only that stage', async () => {
  const stopped: FunnelStep[] = [
    { stage: 'New', value: 100_000, deals: 5, open: 20_000, lost: 80_000 },
    ...funnel.slice(1).map((step) => ({ ...step, value: 0, deals: 0, open: 0, lost: 0 })),
  ]
  renderApp('/', { 'GET dashboard': { ...dashboard, funnel: stopped } })
  await screen.findByRole('heading', { name: 'Where our deals go' })

  await tabTo(stream())
  const said = [tip()]
  for (let step = 0; step < 3; step++) {
    await userEvent.keyboard('{ArrowRight}')
    said.push(tip())
  }
  expect(said).toEqual([
    '$80,000 lost from New',
    '$100,000 reached New, from 5 deals',
    '$20,000 still open in New',
    // There's nothing further to go to.
    '$20,000 still open in New',
  ])
  expect(within(stream()).getAllByText('$0')).toHaveLength(4)
})

test('by keyboard, each chart says what was won in the month', async () => {
  renderApp('/', { 'GET dashboard': dashboard })
  await screen.findByRole('heading', { name: 'Where our deals go' })

  const revenue = region('Revenue won each month')
  await tabTo(within(revenue).getByRole('application'))
  await userEvent.keyboard('{ArrowRight}'.repeat(11))
  expect(within(revenue).getByText('Dec 2026:').textContent).toBe('Dec 2026: $41,200')

  const deals = region('Deals won each month')
  await tabTo(within(deals).getByRole('application'))
  await userEvent.keyboard('{ArrowRight}'.repeat(10))
  expect(within(deals).getByText('Nov 2026:').textContent).toBe('Nov 2026: 3 deals won')
})
