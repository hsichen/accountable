import { useState } from 'react'
import { useParams } from 'react-router'
import { Button } from '../components/button'
import { deleteWords } from '../components/delete-dialog'
import { Loaded } from '../components/messages'
import { count, money } from '../lib/format'
import { useOrganization } from '../lib/queries'
import { pick } from '../lib/validate'
import { ContactForm } from '../records/contact-form'
import { useDealForms } from '../records/deal-forms'
import { OrganizationForm } from '../records/organization-form'
import { WebsiteLink } from './links'
import { Columns, ContactList, DealList, Details, Panel, RecordHead, Side } from './record-page'

export function OrganizationPage() {
  const query = useOrganization(useParams().id!)
  const { addDeal } = useDealForms()
  const [form, setForm] = useState<'edit' | 'contact' | null>(null)
  const close = () => setForm(null)

  return (
    <Loaded
      query={query}
      record={{ kind: 'organization', table: 'Organizations', path: '/organizations' }}
    >
      {(organization) => (
        <>
          <RecordHead
            name={organization.name}
            record={organization}
            about={
              <>
                {count(organization.open_deal_count, 'open deal')} worth{' '}
                <span className="num">{money(organization.open_value)}</span>
              </>
            }
            kind="organizations"
            id={organization.id}
            words={deleteWords('organization', organization)}
            onEdit={() => setForm('edit')}
          />
          <Columns>
            <Side>
              <Panel title="Details">
                <Details
                  rows={[
                    ['Industry', organization.industry],
                    [
                      'Website',
                      organization.website && <WebsiteLink address={organization.website} />,
                    ],
                    ['Notes', organization.notes],
                  ]}
                />
              </Panel>
              <Panel
                title="Contacts"
                action={<Button onClick={() => setForm('contact')}>Add contact</Button>}
              >
                <ContactList contacts={organization.contacts} />
              </Panel>
            </Side>
            <Panel
              title="Deals"
              action={
                <Button
                  onClick={() =>
                    addDeal({ organization: pick(organization.id, organization.name) })
                  }
                >
                  Add deal here
                </Button>
              }
            >
              <DealList deals={organization.deals} empty="No deals here yet." />
            </Panel>
          </Columns>
          {form === 'edit' && <OrganizationForm organization={organization} onClose={close} />}
          {form === 'contact' && <ContactForm organization={organization} onClose={close} />}
        </>
      )}
    </Loaded>
  )
}
