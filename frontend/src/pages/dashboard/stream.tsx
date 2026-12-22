import {
  type KeyboardEvent,
  type PointerEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { count, money, shortMoney } from '../../lib/format'
import type { FunnelStep } from '../../lib/types'
import { HEIGHT, type Ribbon, branchText, ribbonPath, streamLayout } from './stream-layout'
import styles from './stream.module.css'
import tipStyles from './tip.module.css'

const color = (step: FunnelStep) => `var(--${step.stage.toLowerCase()})`

type Mark = {
  id: string
  amount: string
  about: string
  x: number
  y: number
  draw: React.ReactNode
}

/** The sales funnel: what goes on to the next stage, what's still open, and what was lost. */
export function Stream({ funnel }: { funnel: FunnelStep[] }) {
  const frame = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [pointed, setPointed] = useState<{ id: string; x: number; y: number } | null>(null)

  useLayoutEffect(() => {
    const measure = () => setWidth(frame.current!.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(frame.current!)
    return () => observer.disconnect()
  }, [])

  const layout = useMemo(() => (width ? streamLayout(funnel, width) : null), [funnel, width])
  const marks = layout ? marksOf(layout) : []
  const mark = marks.find(({ id }) => id === pointed?.id)

  const point = (event: PointerEvent) => {
    const id = (event.target as Element).closest('[data-mark]')?.getAttribute('data-mark')
    const box = frame.current!.getBoundingClientRect()
    setPointed(id ? { id, x: event.clientX - box.left, y: event.clientY - box.top } : null)
  }

  // By keyboard, the arrow keys go through the amounts from left to right.
  const show = (next: Mark | undefined) => next && setPointed({ id: next.id, x: next.x, y: next.y })
  const step = (event: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (event.key === 'Escape') setPointed(null)
    if (!by) return
    event.preventDefault()
    show(marks[marks.findIndex(({ id }) => id === pointed?.id) + by])
  }

  return (
    <div ref={frame} className={styles.stream} style={{ height: HEIGHT }}>
      <Figures funnel={funnel} />
      {layout && (
        <svg
          width={width}
          height={HEIGHT}
          tabIndex={0}
          role="application"
          aria-label="Sales funnel. Use the arrow keys to hear each amount"
          onPointerMove={point}
          onPointerLeave={() => setPointed(null)}
          onFocus={(event) => event.target.matches(':focus-visible') && !pointed && show(marks[0])}
          onBlur={() => setPointed(null)}
          onKeyDown={step}
        >
          {marks.map(({ id, draw }) => (
            <g key={id} data-mark={id} className={id === mark?.id ? styles.pointed : undefined}>
              {draw}
            </g>
          ))}
          <g className={styles.labels}>
            {layout.labels.map((label) =>
              label.kind === 'stage' ? (
                <g
                  key={label.step.stage}
                  style={
                    label.inside ? { fill: `var(--${label.step.stage.toLowerCase()}-ink)` } : {}
                  }
                >
                  <text x={label.x} y={label.y} className={styles.stage}>
                    {label.step.stage}
                  </text>
                  <text x={label.x} y={label.y + 25} className={`num ${styles.value}`}>
                    {shortMoney(label.step.value)}
                  </text>
                </g>
              ) : (
                <text
                  key={label.step.stage + label.kind}
                  x={label.x}
                  y={label.y}
                  textAnchor="end"
                  className={label.kind === 'lost' ? styles.lost : ''}
                >
                  <tspan className="num">{shortMoney(label.step[label.kind])}</tspan>{' '}
                  {branchText[label.kind]}
                </text>
              ),
            )}
          </g>
        </svg>
      )}
      <div role="status">
        {pointed && mark && (
          <p
            className={tipStyles.tip}
            style={{
              position: 'absolute',
              top: pointed.y,
              left: pointed.x,
              // Near the right-hand edge, it opens to the left.
              transform: `translate(${pointed.x > width * 0.75 ? 'calc(-100% - 12px)' : '12px'}, -120%)`,
            }}
          >
            <strong className="num">{mark.amount}</strong> {mark.about}
          </p>
        )}
      </div>
    </div>
  )
}

/** Everything that can be pointed at. What comes later is drawn on top. */
function marksOf({ blocks, bands, branches }: ReturnType<typeof streamLayout>): Mark[] {
  const middle = ({ from, to, height }: Ribbon) => ({
    x: (from.x + to.x) / 2,
    y: (from.y + to.y + height) / 2,
  })
  const shapes: Mark[] = []
  for (const block of blocks) {
    const { step, x, y, width, height } = block
    const band = bands.find((each) => each.step === step)
    const open = branches.find((each) => each.step === step && each.kind === 'open')
    const lost = branches.find((each) => each.step === step && each.kind === 'lost')
    if (band) {
      shapes.push({
        id: `${step.stage} on`,
        amount: money(band.next.value),
        about: `went on to ${band.next.stage}`,
        ...middle(band),
        draw: (
          <>
            <Shape ribbon={band} fill={`var(--${step.stage.toLowerCase()}-pale)`} overlap={10} />
            {/* Here and not with the open branch, which runs on from its block without a gap. */}
            {open && <path d={ribbonPath(open)} className={styles.gap} />}
          </>
        ),
      })
    }
    if (lost) {
      shapes.push({
        id: `${step.stage} lost`,
        amount: money(step.lost),
        about: `lost from ${step.stage}`,
        ...middle(lost),
        draw: <Shape ribbon={lost} fill="var(--lost)" edged />,
      })
    }
    if (height) {
      const round = Math.min(10, height / 2)
      shapes.push({
        id: step.stage,
        amount: money(step.value),
        about: `reached ${step.stage}, from ${count(step.deals, 'deal')}`,
        x: x + width / 2,
        y,
        draw: (
          <>
            <rect className={styles.gap} x={x} y={y} width={width} height={height} rx={round} />
            <rect
              x={x}
              y={y}
              width={width}
              height={Math.max(height, 1.5)}
              rx={round}
              fill={color(step)}
            />
          </>
        ),
      })
    }
    if (open) {
      shapes.push({
        id: `${step.stage} open`,
        amount: money(step.open),
        about: `still open in ${step.stage}`,
        ...middle(open),
        draw: <Shape ribbon={open} fill={color(step)} />,
      })
    }
  }
  return shapes
}

/** A thin band is drawn at least a line wide, and is as easy to point at as a thick one. */
function Shape({
  ribbon,
  fill,
  overlap,
  edged,
}: {
  ribbon: Ribbon
  fill: string
  overlap?: number
  edged?: boolean
}) {
  const path = ribbonPath(ribbon, overlap)
  return (
    <>
      <path d={path} className={styles.reach} />
      {edged && <path d={path} className={styles.gap} />}
      <path d={path} fill={fill} stroke={fill} strokeWidth={Math.max(0, 1.5 - ribbon.height)} />
    </>
  )
}

/** The same figures as a table, for anyone who can't see the picture. */
const Figures = ({ funnel }: { funnel: FunnelStep[] }) => (
  <table className="unseen">
    <caption>Sales funnel</caption>
    <thead>
      <tr>
        <th>Stage</th>
        <th>Reached</th>
        <th>Deals</th>
        <th>Still open</th>
        <th>Lost</th>
      </tr>
    </thead>
    <tbody>
      {funnel.map(({ stage, value, deals, open, lost }) => (
        <tr key={stage}>
          <th>{stage}</th>
          <td>{money(value)}</td>
          <td>{deals}</td>
          <td>{money(open)}</td>
          <td>{money(lost)}</td>
        </tr>
      ))}
    </tbody>
  </table>
)
