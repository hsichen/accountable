import type { ReactElement, ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { count, money, shortMoney } from '../../lib/format'
import { monthName } from '../../lib/dates'
import type { Month } from '../../lib/types'
import styles from './dashboard.module.css'
import tipStyles from './tip.module.css'

// Recharts sets text colors on the text itself, so they can't come from the style sheet.
const soft = { fill: 'var(--text-soft)' }
const months = {
  dataKey: 'month',
  tickFormatter: monthName,
  tick: soft,
  interval: 0,
  tickLine: false,
  axisLine: false,
  height: 24,
} as const

/** Fills whatever height its panel has. */
const Plot = ({ children }: { children: ReactElement }) => (
  <div className={styles.plot}>
    <ResponsiveContainer width="100%" height="100%" className={styles.chart}>
      {children}
    </ResponsiveContainer>
  </div>
)

type TipProps = {
  active?: boolean
  payload?: readonly { payload?: Month }[]
  show: (month: Month) => ReactNode
}

function Tip({ active, payload, show }: TipProps) {
  const month = payload?.[0]?.payload
  if (!active || !month) return null
  return (
    <p className={tipStyles.tip}>
      {monthName(month.month)} {month.month.slice(0, 4)}: {show(month)}
    </p>
  )
}

/** The months to name on the line: this one, and the best one unless the two would collide. */
export function labeledMonths(all: Month[]): number[] {
  const last = all.length - 1
  const highest = Math.max(...all.map(({ revenue }) => revenue))
  const best = all.findLastIndex(({ revenue }) => revenue === highest)
  const apart = (highest - (all[last]?.revenue ?? 0)) / highest
  return best === last || (best === last - 1 && apart < 0.25) ? [last] : [best, last]
}

/** Whether this month's amount goes under its point, out of the way of a line coming down to it. */
export function goesBelow(all: Month[]): boolean {
  const [before, now] = all.slice(-2).map(({ revenue }) => revenue)
  const highest = Math.max(...all.map(({ revenue }) => revenue))
  // Too near the bottom, it would run into the names of the months.
  return before! > now! && now! > highest * 0.25
}

export function RevenueChart({ data }: { data: Month[] }) {
  const labeled = labeledMonths(data)
  const below = goesBelow(data)
  return (
    <Plot>
      <AreaChart
        data={data}
        title="Revenue won each month"
        margin={{ top: 16, right: 0, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis {...months} padding={{ left: 14, right: 26 }} />
        <YAxis
          width={44}
          tickCount={4}
          tickFormatter={shortMoney}
          tickLine={false}
          axisLine={false}
          tick={{
            ...soft,
            fontFamily: 'var(--font-number)',
            fontSize: 12,
            letterSpacing: '-0.03em',
          }}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={{ stroke: 'var(--chart-cursor)' }}
          content={(props) => (
            <Tip
              {...props}
              show={(month) => <strong className="num">{money(month.revenue)}</strong>}
            />
          )}
        />
        <Area
          type="linear"
          dataKey="revenue"
          isAnimationActive={false}
          stroke="var(--won)"
          strokeWidth={2.5}
          fill="var(--won)"
          fillOpacity={0.07}
          activeDot={{ r: 6, fill: 'var(--won)', stroke: 'var(--panel)', strokeWidth: 2 }}
          dot={({ key, cx, cy, index }) => (
            <circle
              key={key}
              cx={cx}
              cy={cy}
              r={labeled.includes(index) ? 5 : 3}
              fill="var(--won)"
              stroke="var(--panel)"
              strokeWidth={2}
            />
          )}
          label={({ x, y, value, index }) =>
            labeled.includes(index as number) ? (
              <text
                x={x}
                y={Number(y) + (below && index === data.length - 1 ? 22 : -10)}
                textAnchor="middle"
                className={`num ${styles.point}`}
              >
                {shortMoney(Number(value))}
              </text>
            ) : (
              <></>
            )
          }
        />
      </AreaChart>
    </Plot>
  )
}

export const DealsWonChart = ({ data }: { data: Month[] }) => (
  <Plot>
    <BarChart
      data={data}
      title="Deals won each month"
      margin={{ top: 22, right: 0, bottom: 0, left: 0 }}
    >
      <XAxis {...months} />
      <Tooltip
        isAnimationActive={false}
        cursor={{ fill: 'var(--page)' }}
        content={(props) => (
          <Tip {...props} show={(month) => <strong>{count(month.deals, 'deal')} won</strong>} />
        )}
      />
      <Bar
        dataKey="deals"
        fill="var(--won)"
        radius={[4, 4, 0, 0]}
        maxBarSize={22}
        isAnimationActive={false}
      >
        <LabelList
          dataKey="deals"
          position="top"
          fill="var(--text)"
          className={`num ${styles.point}`}
        />
      </Bar>
    </BarChart>
  </Plot>
)
