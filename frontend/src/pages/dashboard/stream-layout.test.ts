import { describe, expect, test } from 'vitest'
import type { FunnelStep } from '../../lib/types'
import { HEIGHT, streamLayout } from './stream-layout'

const names = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won'] as const

/** Builds a funnel from what's still open and lost at each stage, and what was won. */
function funnel(open: number[], lost: number[], won: number): FunnelStep[] {
  let value = won
  const steps = [...names].reverse().map((stage, back) => {
    const place = 4 - back
    if (place < 4) value += (open[place] ?? 0) + (lost[place] ?? 0)
    return { stage, value, deals: 1, open: open[place] ?? 0, lost: lost[place] ?? 0 }
  })
  return steps.reverse()
}

const cases: Record<string, FunnelStep[]> = {
  'the sample data': funnel(
    [259_300, 320_400, 338_500, 352_000],
    [112_000, 131_000, 150_000, 83_000],
    787_000,
  ),
  'no wins': funnel([50_000, 40_000, 30_000, 20_000], [10_000, 10_000, 10_000, 10_000], 0),
  'nothing lost': funnel([50_000, 40_000, 30_000, 20_000], [], 90_000),
  'one open deal': funnel([12_000], [], 0),
  'one won deal': funnel([], [], 12_000),
  'one lost deal': funnel([], [0, 0, 12_000], 0),
  'one huge open deal': funnel(
    [10_000, 10_000, 1_000_000, 10_000],
    [10_000, 10_000, 10_000, 10_000],
    10_000,
  ),
  'one huge lost deal': funnel(
    [10_000, 10_000, 10_000, 10_000],
    [10_000, 10_000, 1_000_000, 10_000],
    10_000,
  ),
  'one huge won deal': funnel(
    [10_000, 10_000, 10_000, 10_000],
    [10_000, 10_000, 10_000, 10_000],
    1_000_000,
  ),
  'nearly all lost at once': funnel([10], [950_000_000], 90_000_000),
  'an open deal beside a won one of the same size': funnel([800_000], [], 200_000),
  'deals worth nothing': funnel([], [], 0),
}

type Box = { left: number; top: number; right: number; bottom: number }
const overlap = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

describe.each(Object.entries(cases))('%s', (_, steps) => {
  describe.each([1136, 1296, 1776])('at %d wide', (width) => {
    const { blocks, bands, branches, labels } = streamLayout(steps, width)

    test('each block is as tall as its value, and what leaves it adds up to the same', () => {
      blocks.forEach((block, place) => {
        expect(Number.isFinite(block.height)).toBe(true)
        const tallest = Math.max(...blocks.map(({ height }) => height))
        if (steps[0]!.value)
          expect(block.height / tallest).toBeCloseTo(steps[place]!.value / steps[0]!.value)
        if (place === 4) return
        const leaving = [...bands, ...branches].filter(({ step }) => step === block.step)
        expect(leaving.reduce((sum, { height }) => sum + height, 0)).toBeCloseTo(block.height)
      })
    })

    test('what leaves a block leaves from its edge, without overlapping', () => {
      for (const block of blocks.slice(0, 4)) {
        const leaving = [...bands, ...branches]
          .filter(({ step }) => step === block.step)
          .sort((a, b) => a.from.y - b.from.y)
        let y = block.y
        for (const ribbon of leaving) {
          expect(ribbon.from.y).toBeCloseTo(y)
          y += ribbon.height
        }
      }
    })

    test('shapes stay inside the panel, and branches end clear of the band', () => {
      for (const { x, y, width: wide, height } of blocks) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x + wide).toBeLessThanOrEqual(width + 0.001)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y + height).toBeLessThanOrEqual(HEIGHT)
      }
      for (const branch of branches) {
        const band = bands.find(({ step }) => step === branch.step)
        expect(branch.to.y).toBeGreaterThanOrEqual(0)
        expect(branch.to.y + branch.height).toBeLessThanOrEqual(HEIGHT)
        if (!band) continue
        const clear =
          branch.kind === 'open'
            ? band.to.y - (branch.to.y + branch.height)
            : branch.to.y - (band.to.y + band.height)
        expect(clear).toBeGreaterThan(0)
      }
    })

    test('labels stay inside the panel and never touch each other', () => {
      for (const { box } of labels) {
        expect(box.left).toBeGreaterThanOrEqual(0)
        expect(box.right).toBeLessThanOrEqual(width)
        expect(box.top).toBeGreaterThanOrEqual(0)
        expect(box.bottom).toBeLessThanOrEqual(HEIGHT)
      }
      labels.forEach((one, place) => {
        for (const other of labels.slice(place + 1)) expect(overlap(one.box, other.box)).toBe(false)
      })
    })

    test("a stage's label is inside its block, or clear of it", () => {
      for (const label of labels) {
        if (label.kind !== 'stage') continue
        const block = blocks.find(({ step }) => step === label.step)!
        // Nothing got this far, so there's no block to be clear of.
        if (!block.height) continue
        const edges = {
          left: block.x,
          top: block.y,
          right: block.x + block.width,
          bottom: block.y + block.height,
        }
        if (label.inside) {
          expect(label.box.top).toBeGreaterThanOrEqual(edges.top)
          expect(label.box.bottom).toBeLessThanOrEqual(edges.bottom)
          expect(label.box.right).toBeLessThanOrEqual(edges.right)
        } else expect(overlap(label.box, edges)).toBe(false)
      }
    })
  })
})

test('every stage is labeled, and only branches with something in them', () => {
  const { labels, branches } = streamLayout(cases['no wins']!, 1296)
  expect(labels.filter(({ kind }) => kind === 'stage')).toHaveLength(5)
  expect(branches).toHaveLength(8)
  const one = streamLayout(cases['one won deal']!, 1296)
  expect(one.branches).toHaveLength(0)
  expect(one.labels).toHaveLength(5)
})

test('the sample data looks like the mockup', () => {
  const { blocks } = streamLayout(cases['the sample data']!, 1296)
  expect(blocks.map(({ height }) => Math.round(height))).toEqual([176, 150, 119, 85, 55])
  expect(blocks.map(({ x }) => Math.round(x))).toEqual([0, 291, 582, 873, 1164])
})
