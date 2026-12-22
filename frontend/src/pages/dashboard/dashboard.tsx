import type { ReactNode } from 'react'
import { Button } from '../../components/button'
import { HeadlineFigures } from '../../components/headline-figures'
import { Loaded, Notice } from '../../components/messages'
import { useDashboard } from '../../lib/queries'
import { useDealForms } from '../../records/deal-forms'
import { DealsWonChart, RevenueChart } from './charts'
import styles from './dashboard.module.css'
import { FollowUps } from './follow-ups'
import { RecentActivity } from './recent-activity'
import { Stream } from './stream'

const ChartPanel = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={styles.panel} aria-label={title}>
    <div className={styles.title}>
      <h2>{title}</h2>
      <span className="soft">Last 12 months</span>
    </div>
    {children}
  </section>
)

export function DashboardPage() {
  const query = useDashboard()
  const { addDeal } = useDealForms()
  return (
    <Loaded query={query}>
      {({ open_pipeline, expected_revenue, funnel, months, follow_ups, recent }) => {
        const won = months.some(({ deals }) => deals > 0)
        const none = <p className={`soft ${styles.none}`}>No deals won in the last 12 months.</p>
        return (
          <>
            <section className={`${styles.panel} ${styles.funnel}`} aria-label="Where our deals go">
              <div className={styles.title}>
                <div>
                  <h1>Where our deals go</h1>
                  <p className="soft">
                    Value of the deals created in the last 12 months, by the stages they reached
                  </p>
                </div>
                <HeadlineFigures pipeline={open_pipeline} expected={expected_revenue} />
              </div>
              {funnel[0]?.deals ? (
                <Stream funnel={funnel} />
              ) : (
                <Notice title="No deals have been added in the last 12 months.">
                  <Button kind="main" onClick={() => addDeal()}>
                    Add deal
                  </Button>
                </Notice>
              )}
            </section>
            <div className={styles.columns}>
              <FollowUps listed={follow_ups} />
              <div className={styles.charts}>
                <ChartPanel title="Revenue won each month">
                  {won ? <RevenueChart data={months} /> : none}
                </ChartPanel>
                <ChartPanel title="Deals won each month">
                  {won ? <DealsWonChart data={months} /> : none}
                </ChartPanel>
              </div>
              <RecentActivity entries={recent} />
            </div>
          </>
        )
      }}
    </Loaded>
  )
}
