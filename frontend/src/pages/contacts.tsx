import { useState } from 'react'
import { Link } from 'react-router'
import { type Column, DataTable } from '../components/data-table'
import { DeleteDialog, deleteWords } from '../components/delete-dialog'
import { Loaded } from '../components/messages'
import { useContacts, useDelete } from '../lib/queries'
import type { Contact } from '../lib/types'
import { ContactForm } from '../records/contact-form'
import { EmailLink, linkStyles } from './links'

const columns: Column<Contact>[] = [
  {
    id: 'name',
    header: 'Name',
    width: '15%',
    value: (contact) => contact.name,
    show: (contact) => (
      <Link to={`/contacts/${contact.id}`} className={linkStyles.name}>
        {contact.name}
      </Link>
    ),
  },
  { id: 'status', header: 'Status', width: '10%', value: (contact) => contact.status },
  { id: 'job_title', header: 'Job title', width: '17%', value: (contact) => contact.job_title },
  {
    id: 'organization',
    header: 'Organization',
    width: '18%',
    value: (contact) => contact.organization_name,
    show: (contact) => (
      <Link to={`/organizations/${contact.organization_id}`} className={linkStyles.quiet}>
        {contact.organization_name}
      </Link>
    ),
  },
  {
    id: 'email',
    header: 'Email',
    width: '27%',
    value: (contact) => contact.email,
    show: (contact) => <EmailLink address={contact.email!} />,
  },
  { id: 'phone', header: 'Phone', width: '13%', value: (contact) => contact.phone },
]

const statuses = {
  label: 'Status',
  value: (contact: Contact) => contact.status,
  options: [
    { label: 'All', value: null },
    { label: 'Leads', value: 'Lead' },
    { label: 'Qualified', value: 'Qualified' },
    { label: 'Customers', value: 'Customer' },
  ],
}

export function ContactsPage() {
  const query = useContacts()
  const remove = useDelete()
  const [form, setForm] = useState<{ contact?: Contact } | null>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)
  const [saved, setSaved] = useState<Contact | null>(null)

  return (
    <Loaded query={query}>
      {(contacts) => (
        <>
          <DataTable
            name="contacts"
            title="Contacts"
            nouns={['contact', 'contacts']}
            empty="The people you deal with go here, from new leads to customers."
            rows={contacts}
            columns={columns}
            initialSort={['name']}
            filter={statuses}
            onAdd={() => setForm({})}
            onEdit={(contact) => setForm({ contact })}
            onDelete={setDeleting}
            saved={saved}
          />
          {form && <ContactForm {...form} onSaved={setSaved} onClose={() => setForm(null)} />}
          {deleting && (
            <DeleteDialog
              words={deleteWords('contact', deleting)}
              onDelete={() => remove('contacts', deleting.id)}
              onClose={() => setDeleting(null)}
            />
          )}
        </>
      )}
    </Loaded>
  )
}
