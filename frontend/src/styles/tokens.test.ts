import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, test } from 'vitest'

const here = import.meta.dirname
const source = join(here, '..')

const withoutComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/.*$/gm, '')

/** The custom properties a selector sets in tokens.css. */
function block(selector: string) {
  const css = withoutComments(readFileSync(join(here, 'tokens.css'), 'utf8'))
  const body = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(
    ([, found]) => found!.trim() === selector,
  )?.[2]
  if (body === undefined) throw new Error(`tokens.css has no ${selector} block`)
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [
      name!,
      value!.trim(),
    ]),
  )
}

const modes = {
  light: () => block(':root'),
  dark: () => ({ ...block(':root'), ...block(":root[data-mode='dark']") }),
}

/** A token's color, following var() to the hex value it ends at. */
function color(tokens: Record<string, string>, name: string): string {
  const value = tokens[`--${name}`]
  if (value === undefined) throw new Error(`No --${name} token`)
  const pointer = value.match(/^var\(--([\w-]+)\)$/)
  if (pointer) return color(tokens, pointer[1]!)
  if (/^#[0-9a-f]{3}$/i.test(value)) return `#${[...value.slice(1)].map((c) => c + c).join('')}`
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`--${name} isn't a solid color: ${value}`)
  return value.toLowerCase()
}

/** Red, green and blue as light, from 0 to 1, undoing sRGB's gamma. */
const linear = (hex: string) =>
  [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]

/** WCAG 2's relative luminance and contrast ratio. */
function luminance(hex: string) {
  const [r, g, b] = linear(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(one: string, other: string) {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a)
  return (light! + 0.05) / (dark! + 0.05)
}

// Text and the background it sits on. Small text needs 4.5 to 1. White on Cerulean is the
// spec's one exception, which is why it's always semibold. The spec rounds it to 4.0, and it's 3.96.
const readable: [ink: string, background: string, least?: number][] = [
  ['text', 'page'],
  ['text', 'panel'],
  ['text-soft', 'page'],
  ['text-soft', 'panel'],
  ['new-ink', 'new'],
  ['qualified-ink', 'qualified'],
  ['proposal-ink', 'proposal'],
  ['negotiation-ink', 'negotiation', 3.95],
  ['won-ink', 'won'],
  ['lost-ink', 'lost'],
  ['late', 'late-pale'],
  ['inverse-ink', 'inverse'],
  ['action-ink', 'action'],
  ['text', 'problem'],
]

describe.each(Object.entries(modes))('in %s mode', (_, tokens) => {
  test.each(readable)('%s on %s is readable', (ink, background, least = 4.5) => {
    const values = tokens()
    expect(contrast(color(values, ink), color(values, background))).toBeGreaterThanOrEqual(least)
  })
})

/** CIE76 color difference, in CIELAB. About 2 is just noticeable, and over 10 is plain to see. */
function difference(one: string, other: string) {
  const [a, b] = [one, other].map(lab)
  return Math.hypot(...a!.map((value, at) => value - b![at]!))
}

function lab(hex: string) {
  const [r, g, b] = linear(hex)
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}

test.each(['lost', 'new', 'qualified', 'proposal', 'negotiation'])(
  "in dark mode, Won's color is plainly different from %s's",
  (stage) => {
    const values = modes.dark()
    expect(difference(color(values, 'won'), color(values, stage))).toBeGreaterThanOrEqual(12)
  },
)

/** Every CSS, TS and TSX file the app is made of. */
const appFiles = () =>
  readdirSync(source, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(css|tsx?)$/.test(file))
    .filter((file) => !/\.test\.tsx?$/.test(file))
    .filter((file) => file !== join('styles', 'tokens.css'))

const namedColors = [
  /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/i,
  /\b(?:rgba?|hsla?)\(/,
  /(?<![\w-])(?:white|black)(?![\w-])/,
  // The brand's own names belong in tokens.css. Elsewhere, a color says what it's for.
  /var\(--(?:sea-green|marigold|coral|cerulean|midnight|sea-mist)\)/,
]

test('no file but tokens.css names a color', () => {
  const found = appFiles().flatMap((file) =>
    withoutComments(readFileSync(join(source, file), 'utf8'))
      .split('\n')
      .flatMap((line, at) =>
        namedColors.some((pattern) => pattern.test(line))
          ? [`${relative(source, join(source, file))}:${at + 1}: ${line.trim()}`]
          : [],
      ),
  )
  expect(found).toEqual([])
})
