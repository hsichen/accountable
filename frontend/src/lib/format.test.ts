import { expect, test } from 'vitest'
import { count, money, percent, shortMoney } from './format'

test('amounts are written in full', () => {
  expect(money(1_270_200)).toBe('$1,270,200')
  expect(money(0)).toBe('$0')
})

test.each([
  [0, '$0'],
  [500, '$500'],
  [999, '$999'],
  [1_000, '$1K'],
  [71_000, '$71K'],
  [999_499, '$999K'],
  [999_500, '$1.00M'],
  [1_270_200, '$1.27M'],
  [999_990_000, '$999.99M'],
  [1_000_000_000, '$1.00B'],
])('in charts, %d is shortened to %s', (value, text) => {
  expect(shortMoney(value)).toBe(text)
})

test('one is singular, and everything else is plural', () => {
  expect(count(1, 'deal')).toBe('1 deal')
  expect(count(2, 'deal')).toBe('2 deals')
  expect(count(0, 'deal')).toBe('0 deals')
  expect(count(3, 'activity', 'activities')).toBe('3 activities')
  expect(count(1_200, 'deal')).toBe('1,200 deals')
})

test('percentages', () => {
  expect(percent(75)).toBe('75%')
})
