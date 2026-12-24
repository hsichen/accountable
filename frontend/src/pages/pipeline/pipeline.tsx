import { DndContext, type DragEndEvent, type DragOverEvent, DragOverlay } from '@dnd-kit/core'
import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '../../components/button'
import { HeadlineFigures } from '../../components/headline-figures'
import { Loaded, Notice } from '../../components/messages'
import { Toast } from '../../components/toast'
import { boardColumn, expectedRevenue, openPipeline } from '../../lib/figures'
import { useDeals } from '../../lib/queries'
import { STAGES, type Stage } from '../../lib/stages'
import type { Deal } from '../../lib/types'
import { useDealForms } from '../../records/deal-forms'
import { ReopenDialog } from '../../records/reopen-dialog'
import { useUndoMove } from '../../records/undo-move'
import { DraggedCard } from './card'
import { Column } from './column'
import {
  type Place,
  announcements,
  findPlace,
  instructions,
  landingPlace,
  useBoardSensors,
} from './dragging'
import { type Move, applyMove, applyUndo, moveTo, needsDate } from './move'
import styles from './pipeline.module.css'
import { useSaveMove, useSaveUndo } from './save-move'
import { cardOf, slideFrom } from './slide'

function Board({ deals: loaded }: { deals: Deal[] }) {
  const { savedDeal } = useDealForms()
  const saveMove = useSaveMove()
  const saveUndo = useSaveUndo()
  const undoMessage = useUndoMove()
  const sensors = useBoardSensors()
  // What's shown is the saved deals with these moves on top. Taking a move out undoes it.
  const [saving, setSaving] = useState<Move[]>([])
  const [reopening, setReopening] = useState<Move | null>(null)
  const [dragged, setDragged] = useState<number | null>(null)
  const [landing, setLanding] = useState<Place | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  // Set along with a move, so the card has its new place in the page before it takes the focus.
  const [toFocus, setToFocus] = useState<{ id: number } | null>(null)
  // The loaded deals with an undo just saved, until they're loaded again with it. The loaded
  // deals take the undo too, but reach the board a moment later, after the card has to slide.
  const [undone, setUndone] = useState<{ over: Deal[]; deals: Deal[] } | null>(null)
  const saved = undone?.over === loaded ? undone.deals : loaded
  // The latest move of each deal. A move saved after a later one of its deal offers no undo,
  // since the undo would undo the later one.
  const lastMove = useRef(new Map<number, Move>())
  // An undo runs when it's pressed, after the board has moved on, so it takes the latest.
  const latest = useRef(saved)
  useEffect(() => {
    latest.current = saved
  })

  const settled = useMemo(
    () => saving.reduce((deals, move) => applyMove(deals, move), saved),
    [saved, saving],
  )
  const deals = useMemo(
    () => (reopening ? applyMove(settled, reopening) : settled),
    [settled, reopening],
  )
  const dealWith = (id: number | undefined) => settled.find((deal) => deal.id === id)

  useEffect(() => {
    if (savedDeal) cardOf(savedDeal.id)?.scrollIntoView({ block: 'nearest' })
  }, [savedDeal])

  useEffect(() => {
    if (toFocus) cardOf(toFocus.id)?.focus()
  }, [toFocus])

  /** Makes a change that puts a card back, and slides it there. */
  const putBack = (id: number, change: () => void) => {
    const from = cardOf(id)?.getBoundingClientRect()
    flushSync(change)
    slideFrom(id, from)
  }

  const undo = async (id: number) => {
    const deal = await saveUndo(id)
    putBack(id, () => {
      const over = latest.current
      setUndone({ over, deals: applyUndo(over, deal) })
      setToFocus({ id })
    })
  }

  /** After a move to another column, the message offers to undo it. */
  const offerUndo = (deal: Deal | undefined, move: Move) => {
    if (deal && deal.stage !== move.stage && lastMove.current.get(move.id) === move) {
      const undoIt = () => undo(move.id)
      undoMessage.offer({ id: deal.id, name: deal.name, stage: move.stage, undo: undoIt })
    }
  }

  const save = async (move: Move) => {
    const deal = dealWith(move.id)
    // A message about this deal's last move is out of date once it moves again.
    lastMove.current.set(move.id, move)
    undoMessage.dismiss(move.id)
    setSaving((moves) => [...moves, move])
    const finish = () => setSaving((moves) => moves.filter((each) => each !== move))
    try {
      await saveMove(move)
      finish()
      offerUndo(deal, move)
    } catch (error) {
      undoMessage.dismiss()
      putBack(move.id, () => {
        finish()
        setProblem(`Couldn't move ${deal?.name}, so it went back. ${(error as Error).message}.`)
      })
    }
  }

  const moveFrom = (event: DragOverEvent) => {
    const place = landingPlace(event)
    if (place === null) return null
    const next = deals.find(({ id }) => id === place)
    return moveTo(deals, Number(event.active.id), next?.stage ?? (place as Stage), next?.id ?? null)
  }

  const stop = () => {
    setDragged(null)
    setLanding(null)
  }

  const goBack = (id: number) => {
    const from = document.querySelector('[data-dragged]')?.getBoundingClientRect()
    stop()
    slideFrom(id, from)
    setToFocus({ id })
  }

  const drop = (event: DragEndEvent) => {
    const move = moveFrom(event)
    if (!move) return goBack(Number(event.active.id))
    stop()
    if (needsDate(deals, move)) return setReopening(move)
    void save(move)
    setToFocus({ id: move.id })
  }

  const card = dealWith(dragged ?? undefined)
  const reopened = dealWith(reopening?.id)
  return (
    <>
      <header className={styles.head}>
        <div>
          <h1>Pipeline</h1>
          <p className="soft">Drag a deal to change its stage or its place</p>
        </div>
        <HeadlineFigures pipeline={openPipeline(deals)} expected={expectedRevenue(deals)} />
      </header>
      <DndContext
        sensors={sensors}
        collisionDetection={findPlace}
        accessibility={{
          announcements: announcements(deals),
          screenReaderInstructions: instructions,
          restoreFocus: false,
        }}
        onDragStart={({ active }) => {
          setDragged(Number(active.id))
          setProblem(null)
        }}
        onDragOver={(event) => setLanding(moveFrom(event) && landingPlace(event))}
        onDragEnd={drop}
        onDragCancel={({ active }) => goBack(Number(active.id))}
      >
        <div className={styles.board}>
          {STAGES.map((stage) => (
            <Column
              key={stage}
              stage={stage}
              deals={boardColumn(deals, stage)}
              landing={landing}
              waiting={reopening?.id}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={null} transition="none">
          {card && <DraggedCard deal={card} />}
        </DragOverlay>
      </DndContext>
      {reopening && reopened && (
        <ReopenDialog
          deal={reopened}
          stage={reopening.stage}
          onReopen={async (close_date) => {
            lastMove.current.set(reopening.id, reopening)
            await saveMove({ ...reopening, close_date })
            offerUndo(reopened, reopening)
          }}
          onClose={() => {
            putBack(reopening.id, () => setReopening(null))
            setToFocus({ id: reopening.id })
          }}
        />
      )}
      <div role="alert" className={styles.problem}>
        {problem && (
          <Toast onDismiss={() => setProblem(null)}>
            <p>{problem}</p>
          </Toast>
        )}
      </div>
    </>
  )
}

const NoDeals = () => {
  const { addDeal } = useDealForms()
  return (
    <>
      <header className={styles.head}>
        <h1>Pipeline</h1>
      </header>
      <div className={styles.none}>
        <Notice title="Your deals go here, in a column for each stage.">
          <Button kind="main" onClick={() => addDeal()}>
            Add deal
          </Button>
        </Notice>
      </div>
    </>
  )
}

export function PipelinePage() {
  const query = useDeals()
  return (
    <Loaded query={query}>
      {(deals) => (deals.length ? <Board deals={deals} /> : <NoDeals />)}
    </Loaded>
  )
}
