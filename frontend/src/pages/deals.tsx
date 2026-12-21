import { useState } from 'react'
import { DataTable } from '../components/data-table'
import { DeleteDialog, deleteWords } from '../components/delete-dialog'
import { Loaded } from '../components/messages'
import { useDeals, useDelete } from '../lib/queries'
import type { Deal } from '../lib/types'
import { useDealForms } from '../records/deal-forms'
import { dealColumns } from './deal-columns'

export function DealsPage() {
  const query = useDeals()
  const remove = useDelete()
  const { addDeal, editDeal, savedDeal } = useDealForms()
  const [deleting, setDeleting] = useState<Deal | null>(null)

  return (
    <Loaded query={query}>
      {(deals) => (
        <>
          <DataTable
            name="deals"
            title="Deals"
            nouns={['deal', 'deals']}
            empty="Your potential sales go here, from first conversation to won or lost."
            rows={deals}
            columns={dealColumns}
            initialSort={['stage']}
            onAdd={() => addDeal()}
            onEdit={editDeal}
            onDelete={setDeleting}
            saved={savedDeal}
          />
          {deleting && (
            <DeleteDialog
              words={deleteWords('deal', deleting)}
              onDelete={() => remove('deals', deleting.id)}
              onClose={() => setDeleting(null)}
            />
          )}
        </>
      )}
    </Loaded>
  )
}
