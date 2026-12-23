import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '../components/button'
import { deleteWords } from '../components/delete-dialog'
import { Loaded } from '../components/messages'
import { Timeline } from '../components/timeline'
import { useContact } from '../lib/queries'
import { pick } from '../lib/validate'
import { ContactForm } from '../records/contact-form'
import { useDealForms } from '../records/deal-forms'
import { EmailLink, linkStyles } from './links'
import { Columns, DealList, Details, Panel, RecordHead, Side } from './record-page'

export function ContactPage() {
  const query = useContact(useParams().id!)
  const { addDeal } = useDealForms()
  const [editing, setEditing] = useState(false)

  return (
    <Loaded query={query} record={{ kind: 'contact', table: 'Contacts', path: '/contacts' }}>
      {(contact) => (
        <>
          <RecordHead
            name={contact.name}
            record={contact}
            about={
              [contact.job_title, contact.organization_name].filter(Boolean).join(', ') ||
              contact.status
            }
            kind="contacts"
            id={contact.id}
            words={deleteWords('contact', contact)}
            onEdit={() => setEditing(true)}
          />
          <Columns>
            <Side>
              <Panel title="Details">
                <Details
                  rows={[
                    ['Status', contact.status],
                    [
                      'Organization',
                      contact.organization_id && (
                        <Link
                          to={`/organizations/${contact.organization_id}`}
                          className={linkStyles.quiet}
                        >
                          {contact.organization_name}
                        </Link>
                      ),
                    ],
                    ['Job title', contact.job_title],
                    ['Email', contact.email && <EmailLink address={contact.email} />],
                    ['Phone', contact.phone],
                  ]}
                />
              </Panel>
              <Panel
                title="Deals"
                action={
                  <Button
                    onClick={() =>
                      addDeal({
                        contact: pick(contact.id, contact.name),
                        organization: pick(contact.organization_id, contact.organization_name),
                      })
                    }
                  >
                    Add deal here
                  </Button>
                }
              >
                <DealList deals={contact.deals} empty="No deals here yet." />
              </Panel>
            </Side>
            <Timeline
              key={contact.id}
              entries={contact.timeline}
              about={{ contact_id: contact.id }}
            />
          </Columns>
          {editing && <ContactForm contact={contact} onClose={() => setEditing(false)} />}
        </>
      )}
    </Loaded>
  )
}
