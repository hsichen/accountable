import { parseDate } from '@internationalized/date'
import { expect, test, vi } from 'vitest'
import { boardColumn, columnFigures, expectedRevenue, isLate, openPipeline } from './figures'
import { makeDeal } from './testing'

const friday = parseDate('2026-12-18')

// The dashboard does the same sum. backend/tests/test_figures.py has the same values.
test.each([
  [[[5, 50]], 3],
  [
    [
      [1, 50],
      [1, 50],
    ],
    1,
  ],
  [[[1, 49]], 0],
  [[[3, 50]], 2],
  [
    [
      [33, 33],
      [33, 33],
      [33, 33],
    ],
    33,
  ],
  [
    [
      [1_000_000_000, 99],
      [1, 50],
    ],
    990_000_001,
  ],
  [[], 0],
])('expected revenue of %j is %d', (deals, expected) => {
  expect(
    expectedRevenue(deals.map(([value, probability]) => makeDeal({ value, probability }))),
  ).toBe(expected)
})

test('only open deals count, and late ones do too', () => {
  const deals = [
    makeDeal({ value: 100, probability: 50, close_date: '2026-11-01' }),
    makeDeal({ value: 200, probability: 50, stage: 'Proposal' }),
    makeDeal({ value: 999, probability: 100, stage: 'Won' }),
    makeDeal({ value: 999, probability: 0, stage: 'Lost' }),
  ]
  expect(openPipeline(deals)).toBe(300)
  expect(expectedRevenue(deals)).toBe(150)
})

test('a deal is late only while it is open and past its close date', () => {
  expect(isLate(makeDeal({ close_date: '2026-12-17' }), friday)).toBe(true)
  expect(isLate(makeDeal({ close_date: '2026-12-18' }), friday)).toBe(false)
  expect(isLate(makeDeal({ close_date: '2026-12-17', stage: 'Won' }), friday)).toBe(false)
})

test('won and lost columns hold the last 90 days', () => {
  const deals = [
    makeDeal({ id: 1, stage: 'Won', close_date: '2026-09-18' }),
    makeDeal({ id: 2, stage: 'Won', close_date: '2026-09-19' }),
    makeDeal({ id: 3, stage: 'New', close_date: '2026-01-01' }),
  ]
  expect(boardColumn(deals, 'Won', friday).map((deal) => deal.id)).toEqual([2])
  expect(boardColumn(deals, 'New', friday).map((deal) => deal.id)).toEqual([3])
})

test('with no day given, the won and lost columns count back from today', () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T12:00'))
  try {
    const deals = [
      makeDeal({ id: 1, stage: 'Lost', close_date: '2026-09-18' }),
      makeDeal({ id: 2, stage: 'Lost', close_date: '2026-09-19' }),
    ]
    expect(boardColumn(deals, 'Lost').map((deal) => deal.id)).toEqual([2])
  } finally {
    vi.useRealTimers()
  }
})

test('deals in the same place keep the order they were added in', () => {
  const deals = [makeDeal({ id: 2, position: 0 }), makeDeal({ id: 1, position: 0 })]
  expect(boardColumn(deals, 'New', friday).map((deal) => deal.id)).toEqual([1, 2])
})

test('a column is in order of its places', () => {
  const deals = [
    makeDeal({ id: 1, position: 2 }),
    makeDeal({ id: 2, position: 0 }),
    makeDeal({ id: 3, position: 1 }),
  ]
  expect(boardColumn(deals, 'New', friday).map((deal) => deal.id)).toEqual([2, 3, 1])
})

test("a column's own figures", () => {
  const deals = [makeDeal({ value: 5, probability: 50 }), makeDeal({ value: 10, probability: 10 })]
  expect(columnFigures(deals)).toEqual({ deals: 2, total: 15, expected: 4 })
})
