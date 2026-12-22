import { render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { CloseDate, DueLabel, StageLabel } from './labels'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T12:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

const shown = (element: React.ReactElement) => render(element).container.textContent

test('a stage label says the stage', () => {
  expect(shown(<StageLabel stage="Negotiation" />)).toBe('Negotiation')
})

test.each([
  ['an open deal due later', { stage: 'New', close_date: '2027-01-08' }, 'Jan 8'],
  [
    'an open deal that is late',
    { stage: 'Proposal', close_date: '2026-12-14' },
    'Dec 144 days late',
  ],
  ['a won deal, which is never late', { stage: 'Won', close_date: '2026-12-14' }, 'Dec 14'],
  ['a deal more than six months away', { stage: 'New', close_date: '2027-08-01' }, 'Aug 1, 2027'],
] as const)('the close date of %s', (_, deal, text) => {
  expect(shown(<CloseDate deal={deal} />)).toBe(text)
})

test('in brief, a late deal says only how late it is', () => {
  expect(shown(<CloseDate deal={{ stage: 'Qualified', close_date: '2026-12-17' }} brief />)).toBe(
    '1 day late',
  )
  expect(shown(<CloseDate deal={{ stage: 'Qualified', close_date: '2026-12-19' }} brief />)).toBe(
    'Dec 19',
  )
})

test.each([
  ['late', '2026-12-14', false, '4 days late'],
  ['due today', '2026-12-18', false, 'Today'],
  ['due later', '2027-01-05', false, 'Jan 5'],
  ['done, however late it was', '2026-12-14', true, 'Dec 14'],
])('a follow-up that is %s', (_, day, done, text) => {
  expect(shown(<DueLabel day={day} done={done} />)).toBe(text)
})
