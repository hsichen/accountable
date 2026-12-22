import { FormDialog } from '../components/form-dialog'
import { DayInput } from '../components/fields'
import { shortDate } from '../lib/dates'
import type { Stage } from '../lib/stages'
import type { Deal } from '../lib/types'
import { closeDate } from '../lib/validate'

type Props = {
  deal: Deal
  stage: Stage
  /** Saves the change. The dialog stays open if this fails. */
  onReopen: (closeDate: string) => Promise<unknown>
  onClose: () => void
}

/** Asks for a new expected close date when a won or lost deal goes back to an open stage. */
export const ReopenDialog = ({ deal, stage, onReopen, onClose }: Props) => (
  <FormDialog
    title={`Reopen ${deal.name}`}
    saveLabel="Reopen deal"
    initial={{ close_date: '' }}
    check={(values): { close_date?: string } => {
      const problem = closeDate(values.close_date, stage, deal.stage)
      return problem ? { close_date: problem } : {}
    }}
    save={(values) => onReopen(values.close_date)}
    onClose={onClose}
  >
    {(form) => (
      <>
        <p>
          It was {deal.stage.toLowerCase()} on {shortDate(deal.close_date)}. When do you expect it
          to close now?
        </p>
        {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a dialog moves focus into itself when it opens */}
        <DayInput label="Close date" hint="Expected" {...form.field('close_date')} autoFocus />
      </>
    )}
  </FormDialog>
)
