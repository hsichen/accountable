import { FormDialog, Pair } from '../components/form-dialog'
import { LongTextInput, SuggestInput, TextInput } from '../components/fields'
import { api } from '../lib/api'
import { useOrganizations, useRefresh } from '../lib/queries'
import type { OpenedOrganization, Organization } from '../lib/types'
import { blankOrganization, checkOrganization } from '../lib/validate'

type Props = {
  organization?: Organization | undefined
  onSaved?: (organization: Organization) => void
  onClose: () => void
}

export function OrganizationForm({ organization, onSaved, onClose }: Props) {
  const refresh = useRefresh()
  const { data: organizations = [] } = useOrganizations()
  const industries = [...new Set(organizations.flatMap(({ industry }) => industry ?? []))].sort()
  const initial = organization
    ? {
        name: organization.name,
        website: organization.website ?? '',
        industry: organization.industry ?? '',
        notes: organization.notes ?? '',
      }
    : blankOrganization

  return (
    <FormDialog
      title={organization ? 'Edit organization' : 'Add organization'}
      saveLabel={organization ? 'Save changes' : 'Add organization'}
      initial={initial}
      check={checkOrganization}
      save={async (values) => {
        const saved = organization
          ? await api.patch<OpenedOrganization>(`organizations/${organization.id}`, values)
          : await api.post<OpenedOrganization>('organizations', values)
        await refresh()
        onSaved?.(saved)
      }}
      onClose={onClose}
    >
      {(form) => (
        <>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a dialog moves focus into itself when it opens */}
          <TextInput label="Name" {...form.field('name')} autoFocus />
          <Pair>
            <TextInput label="Website" {...form.field('website')} />
            <SuggestInput label="Industry" {...form.field('industry')} suggestions={industries} />
          </Pair>
          <LongTextInput label="Notes" {...form.field('notes')} rows={4} />
        </>
      )}
    </FormDialog>
  )
}
