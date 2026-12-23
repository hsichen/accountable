import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { makeContact, makeOrganization } from '../pages/testing'
import { makeDeal } from '../lib/testing'
import { NOT_RESPONDING } from '../lib/api'
import { Reply, renderApp } from '../test-app'

const answers = {
  'GET organizations': [
    makeOrganization({ id: 1, name: 'Vantry Logistics', industry: 'Logistics' }),
    makeOrganization({ id: 2, name: 'Marlowe Freight', industry: null }),
  ],
  'GET contacts': [
    makeContact({ id: 3, name: 'Ivan Petrov', organization_name: 'Marlowe Freight' }),
  ],
  'GET deals': [
    makeDeal({
      id: 4,
      name: 'Van fleet',
      organization_name: 'Vantry Logistics',
      stage: 'Proposal',
    }),
  ],
}

const box = () =>
  screen.findByRole('combobox', { name: 'Search organizations, contacts and deals' })
const headings = () =>
  screen.queryAllByRole('group').map((group) => group.getAttribute('aria-label'))
const options = () => screen.queryAllByRole('option').map((option) => option.textContent)

async function open(more: Record<string, unknown> = {}) {
  const app = renderApp('/no-such-page', { ...answers, ...more })
  return { ...app, input: (await box()) as HTMLInputElement }
}

test('nothing is loaded until the box is used', async () => {
  const { input, requests } = await open()
  expect(input.placeholder).toBe('Search')
  expect(requests.map(({ path }) => path)).not.toContain('organizations')
  await userEvent.click(input)
  await waitFor(() => expect(requests.map(({ path }) => path)).toContain('deals'))
})

test('results show as you type, in groups, with the matched part and a detail line', async () => {
  const { input } = await open()
  await userEvent.type(input, 'van')
  await screen.findAllByRole('option')
  expect(options()).toEqual([
    'Vantry LogisticsLogistics',
    'Ivan PetrovMarlowe Freight',
    'Van fleetVantry LogisticsProposal',
  ])
  const first = screen.getAllByRole('option')[0]!
  expect(within(first).getByText('Van').tagName).toBe('B')
  expect(headings()).toEqual(['Organizations', 'Contacts', 'Deals'])
})

test('groups with no matches are left out', async () => {
  const { input } = await open()
  await userEvent.type(input, 'marlowe')
  await screen.findAllByRole('option')
  expect(headings()).toEqual(['Organizations'])
  expect(options()).toEqual(['Marlowe Freight'])
})

test('"Show all 9" opens the rest of the group in place', async () => {
  const many = Array.from({ length: 9 }, (_, at) =>
    makeOrganization({ id: 10 + at, name: `Acme ${at + 1}` }),
  )
  const { input } = await open({ 'GET organizations': many })
  await userEvent.type(input, 'acme')
  await screen.findAllByRole('option')
  expect(options()).toHaveLength(6)
  await userEvent.click(screen.getByRole('option', { name: 'Show all 9' }))
  await waitFor(() => expect(options()).toHaveLength(9))
  expect(screen.queryByRole('option', { name: 'Show all 9' })).toBeNull()
})

test('arrows and Enter open a record and clear the box', async () => {
  const { input, router } = await open()
  await userEvent.type(input, 'van')
  await screen.findAllByRole('option')
  await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
  await waitFor(() => expect(router.state.location.pathname).toBe('/contacts/3'))
  expect(input.value).toBe('')
  expect(screen.queryAllByRole('option')).toEqual([])
})

test('clicking a result opens it', async () => {
  const { input, router } = await open()
  await userEvent.type(input, 'van')
  const found = await screen.findAllByRole('option')
  await userEvent.click(found.find((option) => option.textContent?.startsWith('Van fleet'))!)
  await waitFor(() => expect(router.state.location.pathname).toBe('/deals/4'))
  expect(input.getAttribute('aria-expanded')).toBe('false')
  expect(input.value).toBe('')
})

test('Escape closes the results, then clears the box', async () => {
  const { input } = await open()
  await userEvent.type(input, 'van')
  await screen.findAllByRole('option')
  await userEvent.keyboard('{Escape}')
  expect(screen.queryAllByRole('option')).toEqual([])
  expect(input.value).toBe('van')
  await userEvent.keyboard('{Escape}')
  expect(input.value).toBe('')
})

test('a search with no matches says so', async () => {
  const { input } = await open()
  await userEvent.type(input, 'smith')
  expect(await screen.findByText("Nothing matches 'smith'")).toBeTruthy()
})

test('while the lists are loading, it says so rather than that nothing matches', async () => {
  const { input } = await open({ 'GET deals': () => new Promise(() => {}) })
  await userEvent.type(input, 'van')
  expect(await screen.findByText('Loading')).toBeTruthy()
  expect(screen.queryByText(/Nothing matches/)).toBeNull()
})

test("when a list can't load, it says Accountable isn't responding", async () => {
  const { input } = await open({ 'GET contacts': new Reply(500) })
  await userEvent.type(input, 'van')
  expect(await screen.findByText(NOT_RESPONDING)).toBeTruthy()
  expect(screen.queryByText(/Nothing matches/)).toBeNull()
})

test('nothing shows while the box is empty', async () => {
  const { input } = await open()
  await userEvent.click(input)
  expect(screen.queryByText(/Nothing matches/)).toBeNull()
  expect(screen.queryAllByRole('option')).toEqual([])
})

test('clicking away keeps the text, and clicking back in shows the results again', async () => {
  const { input } = await open()
  await userEvent.type(input, 'van')
  await screen.findAllByRole('option')
  await userEvent.click(document.body)
  expect(screen.queryAllByRole('option')).toEqual([])
  expect(input.value).toBe('van')
  await userEvent.click(input)
  expect(await screen.findAllByRole('option')).toHaveLength(3)
})
