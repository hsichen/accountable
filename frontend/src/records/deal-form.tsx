import { FormDialog, Pair } from '../components/form-dialog'
import { ChoiceInput, DayInput, TextInput } from '../components/fields'
import { StageLabel } from '../components/labels'
import { RecordPicker } from '../components/record-picker'
import { api } from '../lib/api'
import { currentDay } from '../lib/dates'
import { useContacts, useOrganizations, useRefresh } from '../lib/queries'
import { STAGES, type Stage, fillForStage, isOpenStage, usualProbability } from '../lib/stages'
import type { Contact, Deal, OpenedDeal } from '../lib/types'
import {
  type DealValues,
  type Picked,
  blankDeal,
  checkDeal,
  parseMoney,
  parseProbability,
  pick,
} from '../lib/validate'
import { changedFields, link } from './saving'

export type DealDefaults = { stage?: Stage; organization?: Picked; contact?: Picked }

type Props = {
  deal?: Deal | undefined
  defaults?: DealDefaults
  onSaved?: (deal: Deal) => void
  onClose: () => void
}

function startingValues(deal: Deal | undefined, defaults: DealDefaults): DealValues {
  if (deal) {
    return {
      name: deal.name,
      stage: deal.stage,
      value: deal.value.toLocaleString('en-US'),
      close_date: deal.close_date,
      probability: String(deal.probability),
      organization: pick(deal.organization_id, deal.organization_name),
      contact: pick(deal.contact_id, deal.contact_name),
    }
  }
  const stage = defaults.stage ?? 'New'
  return {
    ...blankDeal,
    ...defaults,
    stage,
    probability: String(usualProbability(stage)),
    close_date: isOpenStage(stage) ? '' : currentDay().toString(),
  }
}

/** What to send: everything for a new deal, or only what changed. */
function toSend(values: DealValues, initial: DealValues, isNew: boolean) {
  const value = parseMoney(values.value)
  const fields = {
    name: { name: values.name },
    stage: { stage: values.stage },
    value: { value: 'value' in value ? value.value : null },
    close_date: { close_date: values.close_date },
    probability: { probability: parseProbability(values.probability) },
    organization: link('organization', values.organization),
    contact: link('contact', values.contact),
  }
  const send = new Set(
    isNew ? (Object.keys(fields) as (keyof DealValues)[]) : changedFields(initial, values),
  )
  // The form showed what a new stage does to these two, so save exactly what it showed.
  if (send.has('stage')) send.add('probability').add('close_date')
  return Object.assign({}, ...[...send].map((field) => fields[field]))
}

/** The contacts to pick from: the organization's own first. */
const contactChoices = (contacts: Contact[], organization: Picked) => {
  const own = (contact: Contact) =>
    organization.id !== null && contact.organization_id === organization.id
  return [...contacts.filter(own), ...contacts.filter((contact) => !own(contact))].map(
    (contact) => ({
      id: contact.id,
      name: contact.name,
      detail: contact.organization_name,
    }),
  )
}

export function DealForm({ deal, defaults = {}, onSaved, onClose }: Props) {
  const refresh = useRefresh()
  const { data: organizations = [] } = useOrganizations()
  const { data: contacts = [] } = useContacts()
  const initial = startingValues(deal, defaults)

  return (
    <FormDialog
      title={deal ? 'Edit deal' : 'Add deal'}
      saveLabel={deal ? 'Save changes' : 'Add deal'}
      initial={initial}
      check={(values) => checkDeal(values, deal?.stage)}
      save={async (values) => {
        const body = toSend(values, initial, !deal)
        const saved = deal
          ? await api.patch<OpenedDeal>(`deals/${deal.id}`, body)
          : await api.post<OpenedDeal>('deals', body)
        await refresh()
        onSaved?.(saved)
      }}
      onClose={onClose}
    >
      {({ values, change, field }) => {
        const open = isOpenStage(values.stage)
        const reopening = deal && !isOpenStage(deal.stage) && open
        return (
          <>
            {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a dialog moves focus into itself when it opens */}
            <TextInput label="Name" {...field('name')} autoFocus />
            <Pair>
              <RecordPicker
                label="Organization"
                {...field('organization')}
                choices={organizations.map(({ id, name, industry }) => ({
                  id,
                  name,
                  detail: industry,
                }))}
              />
              <RecordPicker
                label="Main contact"
                {...field('contact')}
                onChange={(contact) => {
                  const theirs = contacts.find(({ id }) => id === contact.id)
                  const fill = theirs?.organization_id && !values.organization.text.trim()
                  change({
                    contact,
                    ...(fill && {
                      organization: pick(theirs.organization_id, theirs.organization_name),
                    }),
                  })
                }}
                choices={contactChoices(contacts, values.organization)}
              />
            </Pair>
            <Pair>
              <ChoiceInput
                label="Stage"
                {...field('stage')}
                choices={STAGES}
                show={(stage) => <StageLabel stage={stage} />}
                onChange={(stage) =>
                  change(
                    fillForStage(stage, values, deal ? initial : null, currentDay().toString()),
                  )
                }
              />
              <TextInput label="Value" {...field('value')} prefix="$" number />
            </Pair>
            <Pair>
              <DayInput
                label="Close date"
                {...field('close_date')}
                hint={reopening ? 'New date to reopen' : open ? 'Expected' : 'Actual'}
              />
              <TextInput
                label="Probability"
                {...field('probability')}
                hint="%"
                number
                disabled={!open}
              />
            </Pair>
          </>
        )
      }}
    </FormDialog>
  )
}
