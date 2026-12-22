import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  blankActivity,
  blankContact,
  blankDeal,
  blankOrganization,
  checkActivity,
  checkContact,
  checkDeal,
  checkOrganization,
  closeDate,
  UNFINISHED,
  noPick,
  parseMoney,
} from './validate'

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-18T10:00:30-08:00') }))
afterEach(() => vi.useRealTimers())

describe('money', () => {
  test.each([
    ['12500', 12_500],
    ['$12,500', 12_500],
    [' $ 12,500.00 ', 12_500],
    ['0', 0],
    ['1,000,000,000', 1_000_000_000],
  ])('%s is understood', (typed, value) => {
    expect(parseMoney(typed)).toEqual({ value })
  })

  test.each([
    ['', 'Enter a value'],
    ['  ', 'Enter a value'],
    ['-5', "The value can't be negative"],
    ['-$5', "The value can't be negative"],
    ['12.50', 'Enter whole dollars, with no cents'],
    ['1,000,000,001', "The value can't be more than $1,000,000,000"],
    ['999999999999999999999999', "The value can't be more than $1,000,000,000"],
    ['lots', 'Enter a value in dollars, such as 12,500'],
    ['1e5', 'Enter a value in dollars, such as 12,500'],
    ['$', 'Enter a value in dollars, such as 12,500'],
  ])('%j is explained', (typed, error) => {
    expect(parseMoney(typed)).toEqual({ error })
  })
})

describe('an organization', () => {
  test('needs only a name', () => {
    expect(checkOrganization({ ...blankOrganization, name: 'A' })).toEqual({})
    expect(checkOrganization({ ...blankOrganization, name: '  ' })).toEqual({
      name: 'Enter a name',
    })
  })

  test('has limits', () => {
    expect(
      checkOrganization({ ...blankOrganization, name: 'x'.repeat(201), notes: 'x'.repeat(5001) }),
    ).toEqual({
      name: 'Use 200 characters or fewer',
      notes: 'Use 5,000 characters or fewer',
    })
    expect(checkOrganization({ ...blankOrganization, name: 'x'.repeat(200) })).toEqual({})
  })

  test.each(['vantry.example.com', 'http://vantry.example.com/a', 'vantry.example.com:8080', ''])(
    'accepts the website %j',
    (website) => {
      expect(checkOrganization({ ...blankOrganization, name: 'A', website })).toEqual({})
    },
  )

  test.each([
    'javascript:alert(1)',
    'javascript://example.com/%0Aalert(1)',
    'ftp://example.com',
    'vantry',
    'two words.com',
    'example.com:port',
  ])('refuses the website %j', (website) => {
    expect(checkOrganization({ ...blankOrganization, name: 'A', website })).toEqual({
      website: 'Enter a web address, such as example.com',
    })
  })
})

describe('a contact', () => {
  test('needs only a name', () => {
    expect(checkContact({ ...blankContact, name: 'A' })).toEqual({})
    expect(checkContact(blankContact)).toEqual({ name: 'Enter a name' })
  })

  test('has an email that looks like one', () => {
    expect(checkContact({ ...blankContact, name: 'A', email: 'joel@example.com' })).toEqual({})
    expect(checkContact({ ...blankContact, name: 'A', email: 'joel@' })).toEqual({
      email: 'Enter an email address, such as name@example.com',
    })
  })

  test('has an organization picked from the list, or added on purpose', () => {
    const typed = { ...noPick, text: 'Northside Clinic' }
    expect(checkContact({ ...blankContact, name: 'A', organization: typed })).toEqual({
      organization: `Choose one from the list. If it's new, choose "Add 'Northside Clinic'"`,
    })
    expect(
      checkContact({ ...blankContact, name: 'A', organization: { ...typed, isNew: true } }),
    ).toEqual({})
  })
})

describe('a deal', () => {
  const good = { ...blankDeal, name: 'A', value: '100', close_date: '2027-01-08' }

  test('says everything that is missing at once', () => {
    expect(checkDeal(good)).toEqual({})
    expect(checkDeal(blankDeal)).toEqual({
      name: 'Enter a name',
      value: 'Enter a value',
      close_date: 'Choose a close date',
    })
  })

  test('has a probability from 0 to 100', () => {
    for (const probability of ['0', '100', '40', '40%'])
      expect(checkDeal({ ...good, probability })).toEqual({})
    for (const probability of ['', '101', '-1', '12.5', 'x']) {
      expect(checkDeal({ ...good, probability })).toEqual({
        probability: 'Enter a probability from 0 to 100',
      })
    }
  })

  test("can't have closed in the future", () => {
    const won = { ...good, stage: 'Won' as const, probability: '100' }
    expect(checkDeal({ ...won, close_date: '2026-12-18' })).toEqual({})
    expect(checkDeal({ ...won, close_date: '2026-12-19' })).toEqual({
      close_date: "A closed deal's close date can't be in the future",
    })
  })

  test('is reopened with a date of today or later', () => {
    expect(checkDeal({ ...good, close_date: '' }, 'Won')).toEqual({
      close_date: 'Choose a new expected close date',
    })
    expect(checkDeal({ ...good, close_date: '2026-12-17' }, 'Won')).toEqual({
      close_date: 'Choose today or a later date',
    })
    expect(checkDeal({ ...good, close_date: '2026-12-18' }, 'Won')).toEqual({})
    expect(checkDeal({ ...good, close_date: '2026-12-17' }, 'New')).toEqual({})
  })

  test('has a year in full', () => {
    expect(checkDeal({ ...good, close_date: '0026-12-18' })).toEqual({
      close_date: 'Enter the year in full, such as 2026',
    })
  })
})

test('a date that is only partly filled in is explained wherever there is one', () => {
  const problem = 'Enter the whole date, such as 12/28/2026'
  expect(closeDate(UNFINISHED, 'New')).toBe(problem)
  expect(closeDate(UNFINISHED, 'Won')).toBe(problem)
  expect(closeDate(UNFINISHED, 'New', 'Won')).toBe(problem)
  const activity = { ...blankActivity(), description: 'Hello' }
  expect(checkActivity({ ...activity, follow_up_date: UNFINISHED })).toEqual({
    follow_up_date: problem,
  })
  expect(checkActivity({ ...activity, happened_at: UNFINISHED })).toEqual({
    happened_at: 'Enter the whole date and time',
  })
})

describe('an activity', () => {
  test('needs a description', () => {
    expect(checkActivity({ ...blankActivity(), description: ' ' })).toEqual({
      description: 'Enter a description',
    })
    expect(checkActivity({ ...blankActivity(), description: 'Hello' })).toEqual({})
  })

  test("can't have happened in the future", () => {
    const logged = { ...blankActivity(), description: 'Hello' }
    expect(checkActivity({ ...logged, happened_at: '2026-12-18T10:00' })).toEqual({})
    expect(checkActivity({ ...logged, happened_at: '2026-12-18T10:01' })).toEqual({
      happened_at: "This can't be in the future",
    })
    expect(checkActivity({ ...logged, happened_at: '' })).toEqual({
      happened_at: 'Choose when it happened',
    })
  })
})
