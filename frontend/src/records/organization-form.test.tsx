import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import type { Organization } from '../lib/types'
import { addedByDana } from '../lib/testing'
import { Reply, renderApp } from '../test-app'

const organization = (fields: Partial<Organization>): Organization => ({
  id: 1,
  name: 'Northside Clinic',
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_deal_count: 0,
  open_value: 0,
  ...addedByDana,
  ...fields,
})

const existing = [
  organization({ id: 1, name: 'Northside Clinic', industry: 'Healthcare' }),
  organization({ id: 2, name: 'Vantry Logistics', industry: 'Logistics' }),
  organization({ id: 3, name: 'Harbor Dental', industry: 'Healthcare' }),
]

const dialog = () => screen.getByRole('dialog')
const box = (name: string) => within(dialog()).getByRole('textbox', { name }) as HTMLInputElement
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const problemWith = (field: HTMLElement) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join('')

async function openOrganizations(answers: Record<string, unknown> = {}) {
  const app = renderApp('/organizations', { 'GET organizations': existing, ...answers })
  await screen.findByRole('link', { name: 'Northside Clinic' })
  return app
}

test('adding an organization sends what was typed and closes', async () => {
  const added = organization({ id: 4, name: 'Cedar Books', website: 'cedarbooks.com' })
  const { requests } = await openOrganizations({ 'POST organizations': added })
  await press('Add organization')
  expect(within(dialog()).getByRole('heading').textContent).toBe('Add organization')

  await userEvent.type(box('Name'), 'Cedar Books')
  await userEvent.type(box('Website'), 'cedarbooks.com')
  await userEvent.type(within(dialog()).getByRole('combobox', { name: 'Industry' }), 'Retail')
  await userEvent.type(box('Notes'), 'Met at the fair')
  await press('Add organization')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'POST')).toEqual({
    method: 'POST',
    path: 'organizations',
    body: {
      name: 'Cedar Books',
      website: 'cedarbooks.com',
      industry: 'Retail',
      notes: 'Met at the fair',
    },
  })
  // What was saved shows straight away, so the list is loaded again.
  const posted = requests.findIndex(({ method }) => method === 'POST')
  expect(requests.slice(posted + 1).map(({ method, path }) => `${method} ${path}`)).toContain(
    'GET organizations',
  )
})

test('the industries already in use are suggested, once each and in order', async () => {
  await openOrganizations()
  await press('Add organization')
  await userEvent.click(within(dialog()).getByRole('combobox', { name: 'Industry' }))
  await userEvent.keyboard('{ArrowDown}')
  const options = await screen.findAllByRole('option')
  expect(options.map((option) => option.textContent)).toEqual(['Healthcare', 'Logistics'])
})

test('an organization needs a name, and a website must be an address', async () => {
  const { requests } = await openOrganizations()
  await press('Add organization')
  await userEvent.type(box('Website'), 'not a website')
  await press('Add organization')

  expect(problemWith(box('Name'))).toBe('Enter a name')
  expect(problemWith(box('Website'))).toBe('Enter a web address, such as example.com')
  expect(requests.some(({ method }) => method === 'POST')).toBe(false)
  expect(dialog()).toBeTruthy()
})

test("the server's refusal shows beside the field", async () => {
  await openOrganizations({
    'POST organizations': new Reply(422, {
      errors: { name: 'There is already an organization called Northside Clinic' },
    }),
  })
  await press('Add organization')
  await userEvent.type(box('Name'), 'Northside Clinic{Enter}')
  await waitFor(() =>
    expect(problemWith(box('Name'))).toBe(
      'There is already an organization called Northside Clinic',
    ),
  )
  expect(box('Name').value).toBe('Northside Clinic')
})

test('editing starts from the organization as it is, and saves the changes to it', async () => {
  const before = organization({
    id: 2,
    name: 'Vantry Logistics',
    website: 'vantry.com',
    industry: 'Logistics',
    notes: 'Two depots',
  })
  const { requests } = await openOrganizations({
    'GET organizations': [existing[0], before],
    'PATCH organizations/2': { ...before, name: 'Vantry Freight' },
  })
  await press('Edit Vantry Logistics')
  expect(within(dialog()).getByRole('heading').textContent).toBe('Edit organization')
  expect(box('Website').value).toBe('vantry.com')
  expect(box('Notes').value).toBe('Two depots')

  await userEvent.clear(box('Name'))
  await userEvent.type(box('Name'), 'Vantry Freight')
  await press('Save changes')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'PATCH')?.body).toEqual({
    name: 'Vantry Freight',
    website: 'vantry.com',
    industry: 'Logistics',
    notes: 'Two depots',
  })
})

test('an organization with nothing optional filled in edits as empty boxes', async () => {
  const { requests } = await openOrganizations({
    'GET organizations': [organization({})],
    'PATCH organizations/1': organization({ notes: 'Call first' }),
  })
  await press('Edit Northside Clinic')
  expect(box('Website').value).toBe('')
  await userEvent.type(box('Notes'), 'Call first')
  await press('Save changes')
  await waitFor(() =>
    expect(requests.find(({ method }) => method === 'PATCH')?.body).toEqual({
      name: 'Northside Clinic',
      website: '',
      industry: '',
      notes: 'Call first',
    }),
  )
})

test('cancelling after typing asks first', async () => {
  await openOrganizations()
  await press('Add organization')
  await userEvent.type(box('Name'), 'Cedar')
  await press('Cancel')
  expect(screen.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeTruthy()
  await press('Close without saving')
  expect(screen.queryByRole('dialog')).toBeNull()
})
