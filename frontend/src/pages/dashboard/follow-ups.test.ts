import { expect, test } from 'vitest'
import type { FollowUp } from '../../lib/types'
import { withTicked } from './follow-ups'

const followUp = (activity_id: number, due: string): FollowUp => ({
  activity_id,
  due,
  text: 'Call back',
  about: { kind: 'contact', id: 1, name: 'Joel Friedman', organization_name: null },
})
const [a, b, c] = [followUp(1, '2026-12-14'), followUp(3, '2026-12-16'), followUp(2, '2026-12-16')]

test('a ticked follow-up stays where it was after the list refreshes without it', () => {
  expect(withTicked([a!, b!], [c!])).toEqual([a, c, b])
})

test('one that is still listed appears once', () => {
  expect(withTicked([a!, c!, b!], [c!])).toEqual([a, c, b])
})
