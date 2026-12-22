import { parseDate } from '@internationalized/date'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  currentDay,
  currentMinute,
  daysAgo,
  dueLabel,
  fullMoment,
  isPast,
  lateLabel,
  moment,
  monthName,
  shortDate,
} from './dates'

const friday = parseDate('2026-12-18')

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-18T21:30:45-08:00') }))
afterEach(() => vi.useRealTimers())

test('these tests run in Los Angeles', () => {
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/Los_Angeles')
})

test('today is the day on this computer, even late in the evening', () => {
  expect(currentDay().toString()).toBe('2026-12-18')
  expect(currentMinute()).toBe('2026-12-18T21:30')
})

test('a day is never a day out', () => {
  expect(shortDate('2026-12-18', friday)).toBe('Dec 18')
  expect(shortDate('2026-12-01', friday)).toBe('Dec 1')
})

test('the year is added only when a date is more than six months away', () => {
  expect(shortDate('2027-06-18', friday)).toBe('Jun 18')
  expect(shortDate('2027-06-19', friday)).toBe('Jun 19, 2027')
  expect(shortDate('2026-06-18', friday)).toBe('Jun 18')
  expect(shortDate('2026-06-17', friday)).toBe('Jun 17, 2026')
})

test('how late something is', () => {
  expect(lateLabel('2026-12-17', friday)).toBe('1 day late')
  expect(lateLabel('2026-12-04', friday)).toBe('14 days late')
  expect(lateLabel('2025-12-18', friday)).toBe('365 days late')
  expect(lateLabel('2026-12-18', friday)).toBeNull()
  expect(isPast('2026-12-17', friday)).toBe(true)
  expect(isPast('2026-12-18', friday)).toBe(false)
})

test('when a follow-up is due', () => {
  expect(dueLabel('2026-12-14', friday)).toBe('4 days late')
  expect(dueLabel('2026-12-18', friday)).toBe('Today')
  expect(dueLabel('2027-01-05', friday)).toBe('Jan 5')
})

test('when something happened', () => {
  expect(moment('2026-12-18T10:45', friday)).toBe('10:45 AM today')
  expect(moment('2026-12-18T00:05', friday)).toBe('12:05 AM today')
  expect(moment('2026-12-17T10:45', friday)).toBe('Dec 17')
  expect(fullMoment('2026-12-17T14:05', friday)).toBe('Dec 17, 2:05 PM')
  expect(fullMoment('2025-12-17T12:00', friday)).toBe('Dec 17, 2025, 12:00 PM')
  expect(fullMoment('2026-12-18T10:45', friday)).toBe('10:45 AM today')
})

test('counting back days', () => {
  expect(daysAgo(90, friday)).toBe('2026-09-19')
})

test('month names', () => {
  expect(monthName('2026-01')).toBe('Jan')
  expect(monthName('2026-12')).toBe('Dec')
})
