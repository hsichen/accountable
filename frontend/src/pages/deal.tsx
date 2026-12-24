import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { deleteWords } from '../components/delete-dialog'
import { CloseDate } from '../components/labels'
import { Loaded, Problem } from '../components/messages'
import { Timeline } from '../components/timeline'
import { ApiError, api } from '../lib/api'
import { shortDate } from '../lib/dates'
import { money, percent } from '../lib/format'
import { useDeal, useRefresh } from '../lib/queries'
import { STAGES, type Stage, isOpenStage, stageColors } from '../lib/stages'
import type { OpenedDeal } from '../lib/types'
import { useDealForms } from '../records/deal-forms'
import { ReopenDialog } from '../records/reopen-dialog'
import { useSendUndo, useUndoMove } from '../records/undo-move'
import styles from './deal.module.css'
import { linkStyles } from './links'
import { Columns, Details, Panel, RecordHead, Side } from './record-page'

export function DealPage() {
  const query = useDeal(useParams().id!)
  const { editDeal } = useDealForms()

  return (
    <Loaded query={query} record={{ kind: 'deal', table: 'Deals', path: '/deals' }}>
      {(deal) => (
        <>
          <RecordHead
            name={deal.name}
            record={deal}
            about={[deal.organization_name, deal.contact_name].filter(Boolean).join(', ')}
            kind="deals"
            id={deal.id}
            words={deleteWords('deal', deal)}
            onEdit={() => editDeal(deal)}
          />
          <StagePath key={deal.id} deal={deal} />
          <Columns>
            <Side>
              <section className={styles.figures} aria-label="Value">
                <p className={`num ${styles.value}`}>{money(deal.value)}</p>
                <p>
                  {isOpenStage(deal.stage) ? (
                    <>
                      <span className="num">{percent(deal.probability)}</span> likely to close
                    </>
                  ) : (
                    `${deal.stage} on ${shortDate(deal.close_date)}`
                  )}
                </p>
              </section>
              <Panel title="Details">
                <Details
                  rows={[
                    ['Close date', <CloseDate deal={deal} />],
                    ['Probability', <span className="num">{percent(deal.probability)}</span>],
                    [
                      'Organization',
                      deal.organization_id && (
                        <Link
                          to={`/organizations/${deal.organization_id}`}
                          className={linkStyles.quiet}
                        >
                          {deal.organization_name}
                        </Link>
                      ),
                    ],
                    [
                      'Main contact',
                      deal.contact_id && (
                        <Link to={`/contacts/${deal.contact_id}`} className={linkStyles.quiet}>
                          {deal.contact_name}
                        </Link>
                      ),
                    ],
                  ]}
                />
              </Panel>
            </Side>
            <Timeline
              key={deal.id}
              entries={deal.timeline}
              about={{ deal_id: deal.id }}
              onUndone={(undone) => stageButton(undone.stage)?.focus()}
            />
          </Columns>
        </>
      )}
    </Loaded>
  )
}

/** A stage's button on the stage path, to take the focus after an undo. */
const stageButton = (stage: Stage) =>
  [...document.querySelectorAll<HTMLElement>('[aria-label="Stage"] button')].find(
    (button) => button.textContent === stage,
  )

/** The six stages in a row. Pressing one moves the deal there. */
function StagePath({ deal }: { deal: OpenedDeal }) {
  const refresh = useRefresh()
  const undoMessage = useUndoMove()
  const sendUndo = useSendUndo()
  const [reopening, setReopening] = useState<Stage | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  async function save(changes: { stage: Stage; close_date?: string }) {
    const from = deal.stage
    await api.patch(`deals/${deal.id}`, changes)
    await refresh()
    undoMessage.offer({
      id: deal.id,
      name: deal.name,
      stage: changes.stage,
      undo: async () => {
        await sendUndo(deal.id)
        stageButton(from)?.focus()
      },
    })
  }

  async function choose(stage: Stage) {
    setProblem(null)
    if (stage === deal.stage) return
    if (!isOpenStage(deal.stage) && isOpenStage(stage)) return setReopening(stage)
    try {
      await save({ stage })
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setProblem(error.message)
    }
  }

  return (
    <>
      <div role="group" aria-label="Stage" className={styles.path}>
        {STAGES.map((stage) => (
          <button
            key={stage}
            type="button"
            aria-pressed={stage === deal.stage}
            style={stageColors(stage)}
            onClick={() => choose(stage)}
          >
            {stage}
          </button>
        ))}
      </div>
      {problem && <Problem>{problem}</Problem>}
      {reopening && (
        <ReopenDialog
          deal={deal}
          stage={reopening}
          onReopen={(close_date) => save({ stage: reopening, close_date })}
          onClose={() => setReopening(null)}
        />
      )}
    </>
  )
}
