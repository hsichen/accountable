/**
 * Days are handled as days, never passed to new Date(). In US time zones JavaScript reads
 * "2026-12-18" as the evening of the 17th.
 */
import {
  type CalendarDate,
  getLocalTimeZone,
  now,
  parseDate,
  parseDateTime,
  today,
} from '@internationalized/date'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Today, on this computer. */
export const currentDay = (): CalendarDate => today(getLocalTimeZone())

/** The time now as the API writes it: 2026-12-18T10:45 */
export function currentMinute(): string {
  const { year, month, day, hour, minute } = now(getLocalTimeZone())
  const two = (number: number) => String(number).padStart(2, '0')
  return `${year}-${two(month)}-${two(day)}T${two(hour)}:${two(minute)}`
}

const dayNumber = (day: CalendarDate) => day.calendar.toJulianDay(day)

const daysLate = (day: string, from: CalendarDate) => dayNumber(from) - dayNumber(parseDate(day))

export const isPast = (day: string, from = currentDay()) => daysLate(day, from) > 0

export const daysAgo = (days: number, from = currentDay()) => from.subtract({ days }).toString()

/** Dec 18, or Dec 18, 2025 when it's more than six months away. */
export function shortDate(day: string, from = currentDay()): string {
  const date = parseDate(day)
  const far =
    date.compare(from.add({ months: 6 })) > 0 || date.compare(from.subtract({ months: 6 })) < 0
  return `${MONTHS[date.month - 1]} ${date.day}${far ? `, ${date.year}` : ''}`
}

/** "4 days late", or nothing when it isn't late. */
export function lateLabel(day: string, from = currentDay()): string | null {
  const days = daysLate(day, from)
  if (days <= 0) return null
  return days === 1 ? '1 day late' : `${days} days late`
}

/** "4 days late", "Today" or "Jan 5" */
export const dueLabel = (day: string, from = currentDay()) =>
  lateLabel(day, from) ?? (day === from.toString() ? 'Today' : shortDate(day, from))

function clockTime(at: string) {
  const { hour, minute } = parseDateTime(at)
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

const split = (at: string) => at.slice(0, 10)

/** "10:45 AM today" or "Dec 14" */
export const moment = (at: string, from = currentDay()) =>
  split(at) === from.toString() ? `${clockTime(at)} today` : shortDate(split(at), from)

/** "10:45 AM today" or "Dec 14, 3:20 PM" */
export const fullMoment = (at: string, from = currentDay()) =>
  split(at) === from.toString()
    ? moment(at, from)
    : `${shortDate(split(at), from)}, ${clockTime(at)}`

/** "2026-12" is Dec. */
export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1]!
