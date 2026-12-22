import { expect, test } from 'vitest'
import { goesBelow, labeledMonths } from './charts'

const months = (...revenue: number[]) =>
  revenue.map((each, place) => ({
    month: `2026-${String(place + 1).padStart(2, '0')}`,
    revenue: each,
    deals: 1,
  }))

test.each([
  ['the best month and this one', [10, 90, 20, 40], [1, 3]],
  ['once, when this month is the best', [10, 20, 90], [2]],
  ['the latest of two equal best months', [90, 10, 90, 5, 40], [2, 4]],
  ['only this month, when last month was just above it', [10, 100, 90], [2]],
  ['both, when last month was far above it', [10, 100, 20], [1, 2]],
])('the line names %s', (_, revenue, expected) => {
  expect(labeledMonths(months(...revenue))).toEqual(expected)
})

test.each([
  ['under it when the line comes down to it', [10, 90, 60], true],
  ['over it when the line goes up to it', [10, 40, 60], false],
  ['over it when it is too near the bottom', [10, 90, 5], false],
  ['over it when nothing changed', [60, 60], false],
])("this month's amount goes %s", (_, revenue, expected) => {
  expect(goesBelow(months(...revenue))).toBe(expected)
})
