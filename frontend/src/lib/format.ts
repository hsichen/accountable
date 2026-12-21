const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** $1,270,200 */
export const money = (value: number) => `$${whole.format(value)}`

/** $71K or $1.27M. Only for charts, where the full amount shows when you point at it. */
export function shortMoney(value: number): string {
  if (value >= 999_995_000) return `$${(value / 1e9).toFixed(2)}B`
  if (value >= 999_500) return `$${(value / 1e6).toFixed(2)}M`
  if (value >= 1_000) return `$${Math.round(value / 1_000)}K`
  return money(value)
}

export const percent = (value: number) => `${value}%`

/** 1 deal, 2 deals */
export const count = (number: number, one: string, many = `${one}s`) =>
  `${whole.format(number)} ${number === 1 ? one : many}`
