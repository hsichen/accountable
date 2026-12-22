import { useState } from 'react'
import { Link } from 'react-router'
import { type Column, DataTable } from '../components/data-table'
import { DeleteDialog, deleteWords } from '../components/delete-dialog'
import { Loaded } from '../components/messages'
import { money } from '../lib/format'
import { useDelete, useOrganizations } from '../lib/queries'
import type { Organization } from '../lib/types'
import { OrganizationForm } from '../records/organization-form'
import { WebsiteLink, linkStyles } from './links'

const columns: Column<Organization>[] = [
  {
    id: 'name',
    header: 'Name',
    width: '25%',
    value: (organization) => organization.name,
    show: (organization) => (
      <Link to={`/organizations/${organization.id}`} className={linkStyles.name}>
        {organization.name}
      </Link>
    ),
  },
  {
    id: 'industry',
    header: 'Industry',
    width: '16%',
    value: (organization) => organization.industry,
  },
  {
    id: 'website',
    header: 'Website',
    width: '24%',
    value: (organization) => organization.website,
    show: (organization) => <WebsiteLink address={organization.website!} />,
  },
  {
    id: 'contacts',
    header: 'Contacts',
    width: '10%',
    number: true,
    value: (organization) => organization.contact_count,
  },
  {
    id: 'open_deals',
    header: 'Open deals',
    width: '11%',
    number: true,
    value: (organization) => organization.open_deal_count,
  },
  {
    id: 'open_value',
    header: 'Open value',
    width: '14%',
    number: true,
    value: (organization) => organization.open_value,
    text: (organization) => money(organization.open_value),
  },
]

export function OrganizationsPage() {
  const query = useOrganizations()
  const remove = useDelete()
  const [form, setForm] = useState<{ organization?: Organization } | null>(null)
  const [deleting, setDeleting] = useState<Organization | null>(null)
  const [saved, setSaved] = useState<Organization | null>(null)

  return (
    <Loaded query={query}>
      {(organizations) => (
        <>
          <DataTable
            name="organizations"
            title="Organizations"
            nouns={['organization', 'organizations']}
            empty="The companies you do business with go here."
            rows={organizations}
            columns={columns}
            initialSort={['name']}
            onAdd={() => setForm({})}
            onEdit={(organization) => setForm({ organization })}
            onDelete={setDeleting}
            saved={saved}
          />
          {form && <OrganizationForm {...form} onSaved={setSaved} onClose={() => setForm(null)} />}
          {deleting && (
            <DeleteDialog
              words={deleteWords('organization', deleting)}
              onDelete={() => remove('organizations', deleting.id)}
              onClose={() => setDeleting(null)}
            />
          )}
        </>
      )}
    </Loaded>
  )
}
