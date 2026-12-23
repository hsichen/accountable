import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addedByDana } from '../lib/testing'
import { AddedBy } from './added-by'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-22T10:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

const lines = () =>
  [...screen.getByText(/^Added by/).parentElement!.children].map((line) => line.textContent)

test('a record never changed says only who added it, and when', () => {
  render(<AddedBy record={{ ...addedByDana, created_at: '2026-12-18T09:15' }} />)
  expect(lines()).toEqual(['Added by Dana Reyes, Dec 18'])
})

test('once changed, it says who changed it last, and when', () => {
  render(
    <AddedBy
      record={{
        ...addedByDana,
        created_at: '2026-12-18T09:15',
        updated_by_name: 'Sam Ortiz',
        updated_at: '2026-12-20T16:40',
      }}
    />,
  )
  expect(lines()).toEqual(['Added by Dana Reyes, Dec 18', 'Last changed by Sam Ortiz, Dec 20'])
})

test('a sample record was added by "Sample data"', () => {
  render(<AddedBy record={{ ...addedByDana, created_by_name: null }} />)
  expect(lines()).toEqual(['Added by Sample data, Dec 1'])
})
