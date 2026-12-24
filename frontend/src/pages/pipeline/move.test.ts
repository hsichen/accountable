import { parseDate } from '@internationalized/date'
import { expect, test } from 'vitest'
import { boardColumn } from '../../lib/figures'
import type { Stage } from '../../lib/stages'
import { makeDeal } from '../../lib/testing'
import { type Move, applyMove, applyUndo, moveTo, needsDate } from './move'

const today = parseDate('2026-12-18')

// New holds 1, 2, 3 and Qualified holds 4, 5. Proposal is empty. Won holds 6.
const deals = [
  makeDeal({ id: 1, position: 0 }),
  makeDeal({ id: 2, position: 1, probability: 40 }),
  makeDeal({ id: 3, position: 2 }),
  makeDeal({ id: 4, position: 0, stage: 'Qualified', probability: 25 }),
  makeDeal({ id: 5, position: 1, stage: 'Qualified', probability: 25 }),
  makeDeal({ id: 6, position: 0, stage: 'Won', probability: 100, close_date: '2026-12-03' }),
]

const after = (move: Move | null) => {
  expect(move).not.toBeNull()
  return applyMove(deals, move!, today)
}
const ids = (list: typeof deals, stage: Stage) =>
  boardColumn(list, stage, today).map((deal) => deal.id)

test.each<[string, Stage, number | null, number[]]>([
  ['the top', 'Qualified', 4, [2, 4, 5]],
  ['the middle', 'Qualified', 5, [4, 2, 5]],
  ['the end', 'Qualified', null, [4, 5, 2]],
  ['an empty column', 'Proposal', null, [2]],
])('to %s of another column', (_, stage, before, expected) => {
  const moved = after(moveTo(deals, 2, stage, before, today))
  expect(ids(moved, stage)).toEqual(expected)
  expect(ids(moved, 'New')).toEqual([1, 3])
})

test.each<[string, number, number | null, number[]]>([
  ['up', 3, 1, [3, 1, 2]],
  ['up by one', 3, 2, [1, 3, 2]],
  ['down by one', 1, 3, [2, 1, 3]],
  ['down to the end', 1, null, [2, 3, 1]],
])('%s in the same column, which changes nothing else', (_, id, before, expected) => {
  const moved = after(moveTo(deals, id, 'New', before, today))
  expect(ids(moved, 'New')).toEqual(expected)
  expect(moved.map((deal) => ({ ...deal, position: 0 }))).toEqual(
    deals.map((deal) => ({ ...deal, position: 0 })),
  )
})

test.each<[string, number, number | null]>([
  ['on itself', 2, 2],
  ['before the deal that already follows it', 2, 3],
  ['at the end, when already last', 3, null],
])('dropped %s, there is nothing to save', (_, id, before) => {
  expect(moveTo(deals, id, 'New', before, today)).toBeNull()
})

test('a new stage brings its usual probability and keeps the close date', () => {
  const moved = after(moveTo(deals, 2, 'Proposal', null, today)).find((deal) => deal.id === 2)
  expect(moved).toMatchObject({ stage: 'Proposal', probability: 50, close_date: '2027-01-08' })
})

test.each<[Stage, number]>([
  ['Won', 100],
  ['Lost', 0],
])('dropped on %s, it closes today', (stage, probability) => {
  const move = moveTo(deals, 2, stage, null, today)
  expect(needsDate(deals, move!)).toBe(false)
  expect(after(move).find((deal) => deal.id === 2)).toMatchObject({
    stage,
    probability,
    close_date: '2026-12-18',
  })
})

test('reopening needs a date, and then uses it', () => {
  const move = moveTo(deals, 6, 'New', 1, today)!
  expect(needsDate(deals, move)).toBe(true)
  expect(ids(after(move), 'New')).toEqual([6, 1, 2, 3])
  const saved = after({ ...move, close_date: '2027-02-01' }).find((deal) => deal.id === 6)
  expect(saved).toMatchObject({ stage: 'New', probability: 10, close_date: '2027-02-01' })
})

test('moving between won and lost needs no date', () => {
  expect(needsDate(deals, moveTo(deals, 6, 'Lost', null, today)!)).toBe(false)
})

test('a move made twice is the same as made once, so it can sit on top of refreshed deals', () => {
  const move = moveTo(deals, 2, 'Qualified', 5, today)!
  const once = applyMove(deals, move, today)
  expect(applyMove(once, move, today)).toEqual(once)
})

test('a move of a deal that has since been deleted does nothing', () => {
  expect(applyMove(deals, { id: 99, stage: 'New', before_id: null }, today)).toBe(deals)
})

test('an undo puts the deal back as the server says, at its place counted from the top', () => {
  const moved = applyMove(deals, { id: 2, stage: 'Won', before_id: null }, today)
  const undone = makeDeal({ id: 2, stage: 'New', position: 1, probability: 40, value: 900 })
  const back = applyUndo(moved, undone)
  expect(ids(back, 'New')).toEqual([1, 2, 3])
  expect(ids(back, 'Won')).toEqual([6])
  expect(back.find((deal) => deal.id === 2)).toEqual(undone)
  // Made twice, it's the same, so it can sit on top of refreshed deals.
  expect(applyUndo(back, undone)).toEqual(back)
})

test('an undo to a place past the end of a column that has shrunk goes at the end', () => {
  const undone = makeDeal({ id: 6, stage: 'Qualified', position: 5, probability: 25 })
  expect(ids(applyUndo(deals, undone), 'Qualified')).toEqual([4, 5, 6])
})
