import { FormDialog, Pair } from '../components/form-dialog'
import { ChoiceInput, TextInput } from '../components/fields'
import { RecordPicker } from '../components/record-picker'
import { api } from '../lib/api'
import { useOrganizations, useRefresh } from '../lib/queries'
import type { Contact, OpenedContact, Organization } from '../lib/types'
import { type ContactValues, blankContact, checkContact, pick } from '../lib/validate'
import { changedFields, link } from './saving'

type Props = {
  contact?: Contact | undefined
  /** For a new contact that already belongs somewhere. */
  organization?: Pick<Organization, 'id' | 'name'>
  onSaved?: (contact: Contact) => void
  onClose: () => void
}

export function ContactForm({ contact, organization, onSaved, onClose }: Props) {
  const refresh = useRefresh()
  const { data: organizations = [] } = useOrganizations()
  const initial: ContactValues = contact
    ? {
        name: contact.name,
        status: contact.status,
        organization: pick(contact.organization_id, contact.organization_name),
        job_title: contact.job_title ?? '',
        email: contact.email ?? '',
        phone: contact.phone ?? '',
      }
    : {
        ...blankContact,
        organization: organization
          ? pick(organization.id, organization.name)
          : blankContact.organization,
      }

  async function save({ organization, ...values }: ContactValues) {
    const all = { ...values, ...link('organization', organization) }
    let saved: OpenedContact
    if (contact) {
      const changed = changedFields(initial, { ...values, organization }).includes('organization')
      saved = await api.patch(`contacts/${contact.id}`, changed ? all : values)
    } else {
      saved = await api.post('contacts', all)
    }
    await refresh()
    onSaved?.(saved)
  }

  return (
    <FormDialog
      title={contact ? 'Edit contact' : 'Add contact'}
      saveLabel={contact ? 'Save changes' : 'Add contact'}
      initial={initial}
      check={checkContact}
      save={save}
      onClose={onClose}
    >
      {(form) => (
        <>
          <Pair>
            {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a dialog moves focus into itself when it opens */}
            <TextInput label="Name" {...form.field('name')} autoFocus />
            <ChoiceInput
              label="Status"
              {...form.field('status')}
              choices={['Lead', 'Qualified', 'Customer']}
            />
          </Pair>
          <Pair>
            <RecordPicker
              label="Organization"
              {...form.field('organization')}
              choices={organizations.map(({ id, name, industry }) => ({
                id,
                name,
                detail: industry,
              }))}
            />
            <TextInput label="Job title" {...form.field('job_title')} />
          </Pair>
          <Pair>
            <TextInput label="Email" {...form.field('email')} />
            <TextInput label="Phone" {...form.field('phone')} />
          </Pair>
        </>
      )}
    </FormDialog>
  )
}
