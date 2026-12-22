/**
 * The checks a form makes before saving, in the spec's words. backend/schemas.py makes the
 * same checks again, so nothing wrong is ever saved.
 */
import { currentDay, currentMinute } from './dates'
import { money } from './format'
import { type Stage, isOpenStage } from './stages'
import type { ActivityType, Status } from './types'

const LINE_LIMIT = 200
const TEXT_LIMIT = 5_000
const VALUE_LIMIT = 1_000_000_000

export type Errors<Values> = Partial<Record<keyof Values, string>>

/** What a record picker holds: a record from the list, a new one to add by name, or just text. */
export type Picked = { id: number | null; text: string; isNew: boolean }

export const noPick: Picked = { id: null, text: '', isNew: false }
export const pick = (id: number | null, text: string | null): Picked => ({
  id,
  text: text ?? '',
  isNew: false,
})

/** What a date field holds while only part of its date is filled in, so it's never taken for empty or for the old date. */
export const UNFINISHED = 'unfinished'

export const blankOrganization = { name: '', website: '', industry: '', notes: '' }
export type OrganizationValues = typeof blankOrganization

export const blankContact = {
  name: '',
  status: 'Lead' as Status,
  organization: noPick,
  job_title: '',
  email: '',
  phone: '',
}
export type ContactValues = typeof blankContact

export const blankDeal = {
  name: '',
  stage: 'New' as Stage,
  value: '',
  close_date: '',
  probability: '10',
  organization: noPick,
  contact: noPick,
}
export type DealValues = typeof blankDeal

export const blankActivity = () => ({
  type: 'Call' as ActivityType,
  description: '',
  happened_at: currentMinute(),
  follow_up_date: '',
  next_step: '',
  done: false,
})
export type ActivityValues = ReturnType<typeof blankActivity>

/** Reads an amount the way people type it: 12500, $12,500 or $12,500.00 */
export function parseMoney(typed: string): { value: number } | { error: string } {
  const text = typed.replace(/[\s,]/g, '')
  if (!text) return { error: 'Enter a value' }
  if (/^-\$?\d|^\$-\d/.test(text)) return { error: "The value can't be negative" }
  const amount = /^\$?(\d+)(\.\d*)?$/.exec(text)
  if (!amount) return { error: 'Enter a value in dollars, such as 12,500' }
  if (/[1-9]/.test(amount[2] ?? '')) return { error: 'Enter whole dollars, with no cents' }
  const value = Number(amount[1])
  if (value > VALUE_LIMIT) return { error: `The value can't be more than ${money(VALUE_LIMIT)}` }
  return { value }
}

export const parseProbability = (typed: string): number | null => {
  const digits = /^(\d{1,3})\s*%?$/.exec(typed.trim())
  const value = Number(digits?.[1])
  return digits && value <= 100 ? value : null
}

const tooLong = (text: string, limit: number) =>
  text.trim().length > limit
    ? `Use ${limit.toLocaleString('en-US')} characters or fewer`
    : undefined

const line = (text: string) => tooLong(text, LINE_LIMIT)
const name = (text: string) => (text.trim() ? line(text) : 'Enter a name')

function website(typed: string) {
  const text = typed.trim()
  if (!text || line(text)) return line(text)
  const problem = 'Enter a web address, such as example.com'
  try {
    const address = new URL(text.includes('://') ? text : `https://${text}`)
    const good =
      /^https?:$/.test(address.protocol) &&
      !address.username &&
      /^([\p{L}\d_-]+\.)+[\p{L}\d-]{2,}$/u.test(address.hostname) &&
      !/\s/.test(text)
    return good ? undefined : problem
  } catch {
    return problem
  }
}

function email(typed: string) {
  const text = typed.trim()
  if (!text || line(text)) return line(text)
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)
    ? undefined
    : 'Enter an email address, such as name@example.com'
}

function picked({ id, text, isNew }: Picked) {
  if (!text.trim() || id !== null) return undefined
  if (!isNew) return `Choose one from the list. If it's new, choose "Add '${text.trim()}'"`
  return line(text)
}

function day(typed: string) {
  if (typed === UNFINISHED) return 'Enter the whole date, such as 12/28/2026'
  const year = Number(typed.slice(0, 4))
  return typed && (year < 1900 || year > 2999) ? 'Enter the year in full, such as 2026' : undefined
}

/** Keeps only the fields that have something wrong. */
function problems<Values>(errors: Errors<Values>): Errors<Values> {
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message),
  ) as Errors<Values>
}

export const checkOrganization = (values: OrganizationValues) =>
  problems<OrganizationValues>({
    name: name(values.name),
    website: website(values.website),
    industry: line(values.industry),
    notes: tooLong(values.notes, TEXT_LIMIT),
  })

export const checkContact = (values: ContactValues) =>
  problems<ContactValues>({
    name: name(values.name),
    organization: picked(values.organization),
    job_title: line(values.job_title),
    email: email(values.email),
    phone: line(values.phone),
  })

/** `from` is the deal's saved stage, when there is one. */
export const checkDeal = (values: DealValues, from?: Stage) => {
  const value = parseMoney(values.value)
  return problems<DealValues>({
    name: name(values.name),
    value: 'error' in value ? value.error : undefined,
    close_date: closeDate(values.close_date, values.stage, from),
    probability:
      parseProbability(values.probability) === null
        ? 'Enter a probability from 0 to 100'
        : undefined,
    organization: picked(values.organization),
    contact: picked(values.contact),
  })
}

export function closeDate(typed: string, stage: Stage, from?: Stage) {
  const reopening = from !== undefined && !isOpenStage(from) && isOpenStage(stage)
  if (!typed) return reopening ? 'Choose a new expected close date' : 'Choose a close date'
  if (day(typed)) return day(typed)
  const today = currentDay().toString()
  if (reopening && typed < today) return 'Choose today or a later date'
  if (!isOpenStage(stage) && typed > today)
    return "A closed deal's close date can't be in the future"
  return undefined
}

function happenedAt(typed: string) {
  if (!typed) return 'Choose when it happened'
  if (typed === UNFINISHED) return 'Enter the whole date and time'
  return day(typed) ?? (typed > currentMinute() ? "This can't be in the future" : undefined)
}

export const checkActivity = (values: ActivityValues) =>
  problems<ActivityValues>({
    description: values.description.trim()
      ? tooLong(values.description, TEXT_LIMIT)
      : 'Enter a description',
    happened_at: happenedAt(values.happened_at),
    follow_up_date: day(values.follow_up_date),
    next_step: values.follow_up_date ? line(values.next_step) : undefined,
  })
