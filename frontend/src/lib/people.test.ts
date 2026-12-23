import { expect, test } from 'vitest'
import { addedBy, initials } from './people'

test("initials are the first letters of a name's first and last words", () => {
  expect(initials('Dana Reyes')).toBe('DR')
  expect(initials('Mary Ann Smith')).toBe('MS')
  expect(initials('  sam   ortiz ')).toBe('SO')
})

test('a one-word name gives one letter', () => {
  expect(initials('dana.reyes')).toBe('D')
  expect(initials('Ø')).toBe('Ø')
  expect(initials('')).toBe('')
})

test('a record nobody added came with the sample data', () => {
  expect(addedBy('Dana Reyes')).toBe('Dana Reyes')
  expect(addedBy(null)).toBe('Sample data')
  expect(addedBy('')).toBe('Sample data')
})
