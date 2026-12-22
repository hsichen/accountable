import { shortMoney } from '../../lib/format'
import type { FunnelStep } from '../../lib/types'

/**
 * Turns the funnel into shapes and labels for the dashboard's stream. Height is value: what
 * goes on, what's still open and what was lost add up to the height of the block they leave.
 */

type Point = { x: number; y: number }

export type Block = { step: FunnelStep; x: number; y: number; width: number; height: number }

/** A band of one height that curves from a block's edge. Both points are its top corner. */
export type Ribbon = { step: FunnelStep; from: Point; to: Point; height: number }
export type Band = Ribbon & { next: FunnelStep }
export type Branch = Ribbon & { kind: 'open' | 'lost' }

type Box = { left: number; top: number; right: number; bottom: number }
export type StageLabel = Point & { kind: 'stage'; step: FunnelStep; inside: boolean; box: Box }
export type BranchLabel = Point & { kind: 'open' | 'lost'; step: FunnelStep; box: Box }

export const HEIGHT = 354
const BLOCK_WIDTH = 132
const TALLEST = 176
const MIDDLE = 190
/** Where the branches end: open ones hang from here, and lost ones rest here or above. */
const OPEN_TOP = 46
const LOST_TOP = 322
const LOST_BOTTOM = 330
/** Room between the end of a branch and the band beside it. */
const CLEAR = 6
/** A block shorter than this has its label above it. */
const ROOM_FOR_LABEL = 48

/** A generous width for a label, since text can't be measured before it's drawn. */
const widthOf = (text: string, size: number) => text.length * size * 0.62

/** Pixels for each dollar: as tall as fits, without a thick branch running into the band. */
function scaleFor(funnel: FunnelStep[]): number {
  const limits = [TALLEST / (funnel[0]?.value ?? 0)]
  funnel.forEach(({ open, lost }, place) => {
    const onward = (funnel[place + 1]?.value ?? 0) / 2
    if (open) limits.push((MIDDLE - OPEN_TOP - CLEAR) / (open + onward))
    if (lost) limits.push((LOST_BOTTOM - MIDDLE - CLEAR) / (lost + onward))
  })
  const scale = Math.min(...limits)
  return Number.isFinite(scale) ? scale : 0
}

export function streamLayout(funnel: FunnelStep[], width: number) {
  const scale = scaleFor(funnel)
  const stride = (width - BLOCK_WIDTH) / (funnel.length - 1)
  const blocks: Block[] = funnel.map((step, place) => {
    const height = step.value * scale
    return { step, x: place * stride, y: MIDDLE - height / 2, width: BLOCK_WIDTH, height }
  })

  const bands: Band[] = []
  const branches: Branch[] = []
  const labels: (StageLabel | BranchLabel)[] = []

  blocks.forEach((block, place) => {
    const { step, x, y } = block
    const edge = x + BLOCK_WIDTH
    const branchEnd = x + stride * 0.9
    const [open, lost] = [step.open * scale, step.lost * scale]

    const next = blocks[place + 1]
    if (next?.step.value) {
      bands.push({
        step,
        next: next.step,
        from: { x: edge, y: y + open },
        to: { x: next.x, y: next.y },
        height: next.height,
      })
    }
    if (step.open) {
      branches.push({
        step,
        kind: 'open',
        from: { x: edge, y },
        to: { x: branchEnd, y: OPEN_TOP },
        height: open,
      })
      labels.push(branchLabel(step, 'open', { x: branchEnd, y: OPEN_TOP - 10 }))
    }
    if (step.lost) {
      const top = Math.min(LOST_TOP, LOST_BOTTOM - lost)
      const from = { x: edge, y: y + block.height - lost }
      branches.push({ step, kind: 'lost', from, to: { x: branchEnd, y: top }, height: lost })
      labels.push(branchLabel(step, 'lost', { x: branchEnd, y: top + lost + 18 }))
    }
    labels.push(stageLabel(block))
  })

  return { blocks, bands, branches, labels }
}

export const branchText = { open: 'still open', lost: 'lost' }

/** Ends where the branch does. The point is the end of the text's baseline. */
function branchLabel(step: FunnelStep, kind: 'open' | 'lost', { x, y }: Point): BranchLabel {
  const wide = widthOf(`${shortMoney(step[kind])} ${branchText[kind]}`, 13)
  return { kind, step, x, y, box: { left: x - wide, top: y - 12, right: x, bottom: y + 4 } }
}

/** The stage's name, with its value 25 px below. The point is the start of the name's baseline. */
function stageLabel({ step, x, y, height }: Block): StageLabel {
  const inside = height >= ROOM_FOR_LABEL
  const left = inside ? x + 14 : x
  const baseline = inside || !height ? MIDDLE - 8 : y - 35
  const wide = Math.max(widthOf(step.stage, 15), widthOf(shortMoney(step.value), 21))
  const box = { left, top: baseline - 13, right: left + wide, bottom: baseline + 30 }
  return { kind: 'stage', step, inside, x: left, y: baseline, box }
}

/** The outline of a band or branch. It starts a little early, under the block's round corners. */
export function ribbonPath({ from, to, height }: Ribbon, overlap = 0): string {
  const start = from.x - 10
  const end = to.x + overlap
  const middle = (from.x + end) / 2
  return [
    `M${start},${from.y}C${middle},${from.y} ${middle},${to.y} ${end},${to.y}`,
    `V${to.y + height}`,
    `C${middle},${to.y + height} ${middle},${from.y + height} ${start},${from.y + height}Z`,
  ].join('')
}
