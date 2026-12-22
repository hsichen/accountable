import {
  type Announcements,
  type CollisionDetection,
  type DragOverEvent,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { STAGES, type Stage } from '../../lib/stages'
import type { Deal } from '../../lib/types'

/**
 * Where a card can be dropped. A deal's id means in front of that deal, and a stage means the
 * end of that column. Cards don't shift while one is dragged, so these places stay still.
 */
export type Place = number | Stage

type Box = { top: number; left: number; right: number; bottom: number; height: number }
type Boxes = Map<UniqueIdentifier, Box>

/** How far above a column's first card still counts as its top. It covers the heading. */
const HEADING = 170

/** The cards in a column from top to bottom, without the one being dragged. */
function cardsIn(stage: Stage, boxes: Boxes, dragged: UniqueIdentifier): [number, Box][] {
  const column = boxes.get(stage)
  if (!column) return []
  return [...boxes]
    .filter((entry): entry is [number, Box] => {
      const [id, box] = entry
      return (
        typeof id === 'number' &&
        id !== dragged &&
        box.left >= column.left - 1 &&
        box.right <= column.right + 1
      )
    })
    .sort(([, a], [, b]) => a.top - b.top)
}

function placeAt(x: number, y: number, boxes: Boxes, dragged: UniqueIdentifier) {
  const away = (stage: Stage) => {
    const box = boxes.get(stage)
    return box ? Math.max(box.left - x, x - box.right, 0) : Infinity
  }
  const stage = STAGES.reduce((nearest, each) => (away(each) < away(nearest) ? each : nearest))
  const column = boxes.get(stage)
  if (!column || y < column.top - HEADING) return null
  const next = cardsIn(stage, boxes, dragged).find(([, box]) => y < box.top + box.height / 2)
  const place: Place = next ? next[0] : stage
  return { stage, place }
}

type Rect = { top: number; left: number; width: number }

/** When moving by keyboard, a card's place is the one at its top. */
const placeOfCard = ({ top, left, width }: Rect, boxes: Boxes, dragged: UniqueIdentifier) =>
  placeAt(left + width / 2, top + 4, boxes, dragged)

/** Finds the place under the pointer or, when moving by keyboard, at the top of the card. */
export const findPlace: CollisionDetection = ({
  active,
  collisionRect,
  droppableRects,
  pointerCoordinates,
}) => {
  const found = pointerCoordinates
    ? placeAt(pointerCoordinates.x, pointerCoordinates.y, droppableRects, active.id)
    : placeOfCard(collisionRect, droppableRects, active.id)
  return found ? [{ id: found.place }] : []
}

/** Up and down go one place at a time, and left and right go to the next column. */
const nextPlace: KeyboardCoordinateGetter = (event, { active: dragged, context }) => {
  const { collisionRect, droppableRects: boxes } = context
  const here = collisionRect && placeOfCard(collisionRect, boxes, dragged)
  if (!here) return
  const { stage } = here
  const topOf = (column: Stage, place: Place) => {
    const cards = cardsIn(column, boxes, dragged)
    if (typeof place === 'number') return boxes.get(place)!.top
    const last = cards.at(-1)
    return last ? last[1].bottom : boxes.get(column)!.top
  }
  const go = (column: Stage, place: Place) => {
    event.preventDefault()
    return { x: boxes.get(column)!.left, y: topOf(column, place) }
  }

  const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[event.code]
  if (!step) return
  if (event.code === 'ArrowUp' || event.code === 'ArrowDown') {
    const places: Place[] = [...cardsIn(stage, boxes, dragged).map(([id]) => id), stage]
    const next = places[places.indexOf(here.place) + step]
    return next === undefined ? undefined : go(stage, next)
  }
  const column = STAGES[STAGES.indexOf(stage) + step]
  if (!column) return
  const beside = placeOfCard(
    { top: topOf(stage, here.place), left: boxes.get(column)!.left, width: 2 },
    boxes,
    dragged,
  )
  return go(column, beside?.place ?? column)
}

/**
 * Where a card would land now. dnd-kit's own "over" is a moment behind, so a quick arrow key
 * and Space would drop the card one place short.
 */
export const landingPlace = ({ collisions }: Pick<DragOverEvent, 'collisions'>) =>
  (collisions?.[0]?.id ?? null) as Place | null

export const useBoardSensors = () =>
  useSensors(
    // A shorter movement is a click, which opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: nextPlace,
      // Enter opens the deal, so only Space picks it up.
      keyboardCodes: { start: ['Space'], end: ['Space', 'Enter'], cancel: ['Escape'] },
      // Scrolling smoothly, a quick second press would start from the wrong place.
      scrollBehavior: 'auto',
    }),
  )

export const instructions = {
  draggable:
    'Press Enter to open this deal. To move it, press Space, then the arrow keys, then Space again to drop it or Escape to put it back.',
}

/** What a screen reader says during a drag. */
export function announcements(deals: Deal[]): Announcements {
  const find = (id: UniqueIdentifier | null) => deals.find((deal) => deal.id === id)
  const name = (id: UniqueIdentifier) => find(id)?.name ?? 'The deal'
  const where = (place: Place) => {
    const next = find(place)
    return next ? `${next.stage}, before ${next.name}` : `${place}, at the end`
  }
  const wentBack = (id: UniqueIdentifier) => `${name(id)} went back to where it was`
  return {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}`,
    onDragOver: ({ over }) => (over ? where(over.id as Place) : 'Not over a column'),
    onDragEnd: ({ active, over }) => (over ? `Dropped ${name(active.id)}` : wentBack(active.id)),
    onDragCancel: ({ active }) => wentBack(active.id),
  }
}
