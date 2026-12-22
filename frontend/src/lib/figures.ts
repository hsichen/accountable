import type { CalendarDate } from '@internationalized/date'
import { currentDay, daysAgo, isPast } from './dates'
import { type Stage, isOpenStage } from './stages'
import type { Deal } from './types'

const isOpen = (deal: Deal) => isOpenStage(deal.stage)

const total = (deals: Deal[]) => deals.reduce((sum, deal) => sum + deal.value, 0)

export const openPipeline = (deals: Deal[]) => total(deals.filter(isOpen))

/**
 * Value times probability, added up, then rounded once with half a dollar going up.
 * The dashboard does the same sum in backend/figures.py, so the two must match.
 */
export function expectedRevenue(deals: Deal[]): number {
  const percents = deals
    .filter(isOpen)
    .reduce((sum, deal) => sum + deal.value * deal.probability, 0)
  return Math.floor((percents + 50) / 100)
}

export const isLate = (deal: Pick<Deal, 'stage' | 'close_date'>, today?: CalendarDate) =>
  isOpenStage(deal.stage) && isPast(deal.close_date, today)

/** The deals in one column, top to bottom. Won and Lost hold only the last 90 days. */
export function boardColumn(deals: Deal[], stage: Stage, today = currentDay()): Deal[] {
  const since = daysAgo(90, today)
  return deals
    .filter((deal) => deal.stage === stage && (isOpenStage(stage) || deal.close_date >= since))
    .sort((a, b) => a.position - b.position || a.id - b.id)
}

export const columnFigures = (deals: Deal[]) => ({
  deals: deals.length,
  total: total(deals),
  expected: expectedRevenue(deals),
})
