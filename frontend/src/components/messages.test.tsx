import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { api } from '../lib/api'
import { createQueryClient } from '../lib/queries'
import { type Answers, Reply, stubApi } from '../test-app'
import { Loaded, Notice, Problem } from './messages'

type Deal = { id: number; name: string }

function DealName({ record = false }: { record?: boolean }) {
  const query = useQuery({ queryKey: ['deals', 3], queryFn: () => api.get<Deal>('deals/3') })
  return (
    <Loaded
      query={query}
      {...(record && { record: { kind: 'deal', table: 'Deals', path: '/deals' } })}
    >
      {(deal) => <h1>{deal.name}</h1>}
    </Loaded>
  )
}

function show(answers: Answers, { record = false } = {}) {
  const api = stubApi(answers)
  const client = createQueryClient()
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DealName record={record} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...api, client }
}

const tryAgain = () => screen.getByRole('button', { name: 'Try again' })

test('it says it is loading, then shows what loaded', async () => {
  show({ 'GET deals/3': { id: 3, name: 'Lighting controls' } })
  expect(screen.getByRole('status').textContent).toBe('Loading')
  expect((await screen.findByRole('heading')).textContent).toBe('Lighting controls')
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('a load that fails says so, and Try again loads it', async () => {
  let up = false
  const { requests } = show({
    'GET deals/3': () => (up ? { id: 3, name: 'Lighting controls' } : new Reply(500)),
  })
  expect((await screen.findByRole('alert')).textContent).toContain("Accountable isn't responding")
  up = true
  await userEvent.click(tryAgain())
  expect((await screen.findByRole('heading')).textContent).toBe('Lighting controls')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(requests).toHaveLength(2)
})

test('with nothing loaded yet, Try again says it is loading again', async () => {
  let up = false
  let answer: (deal: Deal) => void = () => {}
  show({
    'GET deals/3': () => (up ? new Promise((resolve) => (answer = resolve)) : new Reply(500)),
  })
  await screen.findByRole('alert')
  up = true
  await userEvent.click(tryAgain())
  expect(screen.getByRole('status').textContent).toBe('Loading')
  expect(screen.queryByRole('alert')).toBeNull()
  answer({ id: 3, name: 'Lighting controls' })
  expect((await screen.findByRole('heading')).textContent).toBe('Lighting controls')
})

test('a refresh that fails keeps showing what was loaded, with the problem', async () => {
  let reply: () => unknown = () => ({ id: 3, name: 'Lighting controls' })
  const { client } = show({ 'GET deals/3': () => reply() })
  await screen.findByRole('heading')
  reply = () => new Reply(500)
  await client.refetchQueries()
  expect((await screen.findByRole('alert')).textContent).toContain("Accountable isn't responding")
  expect(screen.getByRole('heading').textContent).toBe('Lighting controls')

  // While it's trying again, Try again is turned off.
  let answer: (deal: Deal) => void = () => {}
  reply = () => new Promise((resolve) => (answer = resolve))
  await userEvent.click(tryAgain())
  expect((tryAgain() as HTMLButtonElement).disabled).toBe(true)
  answer({ id: 3, name: 'Lighting controls' })
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(screen.getByRole('heading').textContent).toBe('Lighting controls')
})

test('a record that no longer exists offers the way back to its table', async () => {
  show({ 'GET deals/3': new Reply(404) }, { record: true })
  expect(await screen.findByText('This deal no longer exists')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Go to Deals' }).getAttribute('href')).toBe('/deals')
  expect(screen.queryByRole('alert')).toBeNull()
})

test('a list that is not found is a problem, not a missing record', async () => {
  show({ 'GET deals/3': new Reply(404) })
  expect((await screen.findByRole('alert')).textContent).toContain("Accountable isn't responding")
  expect(screen.queryByRole('link')).toBeNull()
})

test('a problem is read out, with what can be done about it', () => {
  render(<Problem action={<button type="button">Retry</button>}>Something broke</Problem>)
  const alert = screen.getByRole('alert')
  expect(alert.textContent).toBe('Something broke' + 'Retry')
  expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
})

test('a notice has a title, and what to do', () => {
  render(
    <Notice title="No deals yet">
      <button type="button">Add deal</button>
    </Notice>,
  )
  expect(screen.getByText('No deals yet')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Add deal' })).toBeTruthy()
})
