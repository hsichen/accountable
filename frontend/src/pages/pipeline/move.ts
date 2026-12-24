import type { CalendarDate } from '@internationalized/date'
import { currentDay } from '../../lib/dates'
import { boardColumn } from '../../lib/figures'
import { type Stage, isOpenStage, usualProbability } from '../../lib/stages'
import type { Deal } from '../../lib/types'

/** One change on the board, in the shape the server takes. */
export type Move = {
  id: number
  stage: Stage
  /** The deal it goes in front of, or null for the end of the column. */
  before_id: number | null
  /** Only for a won or lost deal that's being reopened. */
  close_date?: string
}

/** The move for a card dropped in front of another, or null if that's where it already was. */
export function moveTo(
  deals: Deal[],
  id: number,
  stage: Stage,
  before: number | null,
  today = currentDay(),
): Move | null {
  const column = boardColumn(deals, stage, today)
  const place = column.findIndex((deal) => deal.id === id)
  const next = column[place + 1]?.id ?? null
  if (place >= 0 && (before === id || before === next)) return null
  return { id, stage, before_id: before }
}

export function needsDate(deals: Deal[], move: Move): boolean {
  const deal = deals.find(({ id }) => id === move.id)
  return Boolean(deal && !isOpenStage(deal.stage) && isOpenStage(move.stage))
}

/** The deals as they'll be after a move, by the same rules as the server. */
export function applyMove(deals: Deal[], move: Move, today: CalendarDate = currentDay()): Deal[] {
  const deal = deals.find(({ id }) => id === move.id)
  if (!deal) return deals

  const moved = { ...deal, stage: move.stage }
  if (move.stage !== deal.stage) {
    moved.probability = usualProbability(move.stage)
    if (!isOpenStage(move.stage)) moved.close_date = today.toString()
    // Until a date is chosen for a reopened deal, today's stands in, so it isn't late.
    else if (!isOpenStage(deal.stage)) moved.close_date = move.close_date ?? today.toString()
  }

  // The whole column, including won and lost deals too old for the board to show.
  const column = deals
    .filter(({ id, stage }) => stage === move.stage && id !== move.id)
    .sort((a, b) => a.position - b.position || a.id - b.id)
  const place = column.findIndex(({ id }) => id === move.before_id)
  column.splice(place < 0 ? column.length : place, 0, moved)

  const placed = new Map(column.map((each, position) => [each.id, { ...each, position }]))
  return deals.map((each) => placed.get(each.id) ?? each)
}

/** The deals after an undo, with the deal as the server put it back. */
export function applyUndo(deals: Deal[], undone: Deal): Deal[] {
  // The server counts the place from the top of the whole column, as applyMove does.
  const column = deals
    .filter(({ id, stage }) => stage === undone.stage && id !== undone.id)
    .sort((a, b) => a.position - b.position || a.id - b.id)
  const before_id = column[undone.position]?.id ?? null
  const placed = applyMove(deals, { id: undone.id, stage: undone.stage, before_id })
  return placed.map((deal) =>
    deal.id === undone.id ? { ...undone, position: deal.position } : deal,
  )
}
