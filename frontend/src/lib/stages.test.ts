import { describe, expect, test } from 'vitest'
import { OPEN_STAGES, STAGES, fillForStage, isOpenStage, usualProbability } from './stages'

test('stages are in pipeline order, and the first four are open', () => {
  expect(STAGES).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
  expect(OPEN_STAGES).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation'])
  expect(STAGES.filter(isOpenStage)).toEqual([...OPEN_STAGES])
})

test('each stage has its usual probability', () => {
  expect(STAGES.map(usualProbability)).toEqual([10, 25, 50, 75, 100, 0])
})

describe('picking a stage in a form', () => {
  const today = '2026-12-18'
  const saved = { stage: 'Proposal', probability: '40', close_date: '2027-02-01' } as const

  test('between open stages, only the probability changes', () => {
    expect(fillForStage('Negotiation', saved, saved, today)).toEqual({
      stage: 'Negotiation',
      probability: '75',
      close_date: '2027-02-01',
    })
  })

  test('closing a deal fills in today', () => {
    expect(fillForStage('Won', saved, saved, today)).toEqual({
      stage: 'Won',
      probability: '100',
      close_date: today,
    })
    expect(fillForStage('Lost', saved, saved, today)).toEqual({
      stage: 'Lost',
      probability: '0',
      close_date: today,
    })
  })

  test('going back to the saved stage brings back what was saved', () => {
    const won = fillForStage('Won', saved, saved, today)
    expect(fillForStage('Proposal', won, saved, today)).toEqual(saved)
  })

  test('from Won to another open stage, before saving, brings back the close date', () => {
    const won = fillForStage('Won', saved, saved, today)
    expect(fillForStage('New', won, saved, today).close_date).toBe('2027-02-01')
  })

  test('reopening a closed deal asks for a new date', () => {
    const closed = { stage: 'Won', probability: '100', close_date: '2026-12-01' } as const
    expect(fillForStage('New', closed, closed, today)).toEqual({
      stage: 'New',
      probability: '10',
      close_date: '',
    })
  })

  test('a new deal has nothing saved to go back to', () => {
    const blank = { stage: 'New', probability: '10', close_date: '' } as const
    const won = fillForStage('Won', blank, null, today)
    expect(won.close_date).toBe(today)
    expect(fillForStage('New', won, null, today)).toEqual(blank)
  })
})
