export const OPEN_STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation'] as const
export const STAGES = [...OPEN_STAGES, 'Won', 'Lost'] as const

export type Stage = (typeof STAGES)[number]
export type OpenStage = (typeof OPEN_STAGES)[number]

const usual: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
}

export const usualProbability = (stage: Stage) => usual[stage]

export const isOpenStage = (stage: Stage): stage is OpenStage => stage !== 'Won' && stage !== 'Lost'

/** Each stage's color as CSS variables, for anything that shows a stage. */
export const stageColors = (stage: Stage) => {
  const name = stage.toLowerCase()
  return { '--stage': `var(--${name})`, '--stage-ink': `var(--${name}-ink)` } as React.CSSProperties
}

type StageFields = { stage: Stage; probability: string; close_date: string }

/**
 * What a form shows after a stage is picked. The server applies the same rules when saving.
 * `saved` is the deal as it was when the form opened, or null for a new deal.
 */
export function fillForStage(
  stage: Stage,
  shown: Readonly<StageFields>,
  saved: Readonly<StageFields> | null,
  today: string,
): StageFields {
  if (stage === saved?.stage)
    return { stage, probability: saved.probability, close_date: saved.close_date }
  const probability = String(usualProbability(stage))
  if (!isOpenStage(stage)) return { stage, probability, close_date: today }
  // Coming back from Won or Lost, today's date no longer means anything.
  const before = saved && isOpenStage(saved.stage) ? saved.close_date : ''
  return { stage, probability, close_date: isOpenStage(shown.stage) ? shown.close_date : before }
}
