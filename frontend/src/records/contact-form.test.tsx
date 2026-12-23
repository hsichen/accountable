import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import type { Contact, OpenedOrganization, Organization } from '../lib/types'
import { addedByDana } from '../lib/testing'
import { Reply, renderApp } from '../test-app'

const organization = (fields: Partial<Organization>): Organization => ({
  id: 1,
  name: 'Northside Clinic',
  website: null,
  industry: 'Healthcare',
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_deal_count: 0,
  open_value: 0,
  ...addedByDana,
  ...fields,
})

const contact = (fields: Partial<Contact>): Contact => ({
  id: 1,
  name: 'Dana Reyes',
  email: null,
  phone: null,
  job_title: null,
  status: 'Lead',
  organization_id: null,
  organization_name: null,
  activity_count: 0,
  deal_count: 0,
  ...addedByDana,
  ...fields,
})

const organizations = [
  organization({ id: 1, name: 'Northside Clinic' }),
  organization({ id: 2, name: 'Vantry Logistics', industry: 'Logistics' }),
]

const dana = contact({
  id: 7,
  name: 'Dana Reyes',
  email: 'dana@northside.org',
  phone: '555-0100',
  job_title: 'Office manager',
  status: 'Qualified',
  organization_id: 1,
  organization_name: 'Northside Clinic',
})

const dialog = () => screen.getByRole('dialog')
const box = (name: string) => within(dialog()).getByRole('textbox', { name }) as HTMLInputElement
const organizationBox = () =>
  within(dialog()).getByRole('combobox', { name: 'Organization' }) as HTMLInputElement
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const problemWith = (field: HTMLElement) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join('')
const sent = (requests: { method: string; body: unknown }[], method: string) =>
  requests.find((request) => request.method === method)?.body

async function openContacts(answers: Record<string, unknown> = {}) {
  const app = renderApp('/contacts', {
    'GET contacts': [dana],
    'GET organizations': organizations,
    ...answers,
  })
  await screen.findByRole('button', { name: 'Add contact' })
  return app
}

async function chooseStatus(status: string) {
  await userEvent.click(within(dialog()).getByRole('button', { name: /Status/ }))
  await userEvent.click(await screen.findByRole('option', { name: status }))
}

test('adding a contact at an organization in the list sends its id', async () => {
  const { requests } = await openContacts({ 'POST contacts': { ...dana, deals: [], timeline: [] } })
  await press('Add contact')
  expect(within(dialog()).getByRole('heading').textContent).toBe('Add contact')

  await userEvent.type(box('Name'), 'Sam Okafor')
  await chooseStatus('Customer')
  await userEvent.type(organizationBox(), 'vant')
  await userEvent.click(await screen.findByRole('option', { name: /Vantry Logistics/ }))
  await userEvent.type(box('Job title'), 'Dispatcher')
  await userEvent.type(box('Email'), 'sam@vantry.com')
  await userEvent.type(box('Phone'), '555-0199')
  await press('Add contact')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(requests, 'POST')).toEqual({
    name: 'Sam Okafor',
    status: 'Customer',
    organization_id: 2,
    job_title: 'Dispatcher',
    email: 'sam@vantry.com',
    phone: '555-0199',
  })
})

test('a contact can be added at a new organization, named on the spot', async () => {
  const { requests } = await openContacts({ 'POST contacts': { ...dana, deals: [], timeline: [] } })
  await press('Add contact')
  await userEvent.type(box('Name'), 'Sam Okafor')
  await userEvent.type(organizationBox(), 'Cedar Books')
  await userEvent.click(await screen.findByRole('option', { name: "Add 'Cedar Books'" }))
  await press('Add contact')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(requests, 'POST')).toEqual({
    name: 'Sam Okafor',
    status: 'Lead',
    new_organization_name: 'Cedar Books',
    job_title: '',
    email: '',
    phone: '',
  })
})

test('a contact needs a name, a real email, and an organization chosen from the list', async () => {
  const { requests } = await openContacts()
  await press('Add contact')
  await userEvent.type(box('Email'), 'dana at northside')
  await userEvent.type(organizationBox(), 'North')
  await userEvent.tab()
  await press('Add contact')

  expect(problemWith(box('Name'))).toBe('Enter a name')
  expect(problemWith(box('Email'))).toBe('Enter an email address, such as name@example.com')
  expect(problemWith(organizationBox())).toBe(
    `Choose one from the list. If it's new, choose "Add 'North'"`,
  )
  expect(sent(requests, 'POST')).toBeUndefined()
})

test("the server's refusal of a new organization's name shows beside Organization", async () => {
  await openContacts({
    'POST contacts': new Reply(422, {
      errors: { new_organization_name: 'There is already an organization called Cedar Books' },
    }),
  })
  await press('Add contact')
  await userEvent.type(box('Name'), 'Sam Okafor')
  await userEvent.type(organizationBox(), 'Cedar Books')
  await userEvent.click(await screen.findByRole('option', { name: "Add 'Cedar Books'" }))
  await press('Add contact')

  await waitFor(() =>
    expect(problemWith(organizationBox())).toBe(
      'There is already an organization called Cedar Books',
    ),
  )
  expect(dialog()).toBeTruthy()
})

test('editing a contact sends only the details when the organization stays the same', async () => {
  const { requests } = await openContacts({
    'PATCH contacts/7': { ...dana, job_title: 'Practice manager', deals: [], timeline: [] },
  })
  await press('Edit Dana Reyes')
  expect(within(dialog()).getByRole('heading').textContent).toBe('Edit contact')
  expect(organizationBox().value).toBe('Northside Clinic')
  expect(box('Email').value).toBe('dana@northside.org')

  await userEvent.clear(box('Job title'))
  await userEvent.type(box('Job title'), 'Practice manager')
  await press('Save changes')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(requests, 'PATCH')).toEqual({
    name: 'Dana Reyes',
    status: 'Qualified',
    job_title: 'Practice manager',
    email: 'dana@northside.org',
    phone: '555-0100',
  })
})

test('moving a contact to another organization sends the new one', async () => {
  const { requests } = await openContacts({
    'PATCH contacts/7': { ...dana, organization_id: 2, deals: [], timeline: [] },
  })
  await press('Edit Dana Reyes')
  await userEvent.clear(organizationBox())
  await userEvent.type(organizationBox(), 'Vantry')
  await userEvent.click(await screen.findByRole('option', { name: /Vantry Logistics/ }))
  await press('Save changes')

  await waitFor(() => expect(sent(requests, 'PATCH')).toMatchObject({ organization_id: 2 }))
})

test('taking a contact away from their organization sends no organization', async () => {
  const { requests } = await openContacts({
    'PATCH contacts/7': { ...dana, organization_id: null, deals: [], timeline: [] },
  })
  await press('Edit Dana Reyes')
  await userEvent.clear(organizationBox())
  await userEvent.tab()
  await press('Save changes')

  await waitFor(() => expect(sent(requests, 'PATCH')).toMatchObject({ organization_id: null }))
})

test('a contact with no details yet edits as empty boxes', async () => {
  await openContacts({ 'GET contacts': [contact({ id: 3, name: 'Lee Park' })] })
  await press('Edit Lee Park')
  expect(box('Job title').value).toBe('')
  expect(box('Email').value).toBe('')
  expect(box('Phone').value).toBe('')
  expect(organizationBox().value).toBe('')
})

test("adding a contact from an organization's page starts them there", async () => {
  const opened: OpenedOrganization = { ...organizations[0]!, contacts: [], deals: [] }
  const { requests } = renderApp('/organizations/1', {
    'GET organizations/1': opened,
    'GET organizations': organizations,
    'POST contacts': { ...dana, deals: [], timeline: [] },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Add contact' }))
  expect(organizationBox().value).toBe('Northside Clinic')

  await userEvent.type(box('Name'), 'Sam Okafor{Enter}')
  await waitFor(() => expect(sent(requests, 'POST')).toMatchObject({ organization_id: 1 }))
})

test('cancelling an edit with nothing changed just closes', async () => {
  await openContacts()
  await press('Edit Dana Reyes')
  await press('Cancel')
  expect(screen.queryByRole('dialog')).toBeNull()
})
