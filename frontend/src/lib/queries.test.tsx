import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { type Answers, Reply, stubApi } from '../test-app'
import {
  createQueryClient,
  useContact,
  useContacts,
  useDashboard,
  useDeal,
  useDeals,
  useDelete,
  useOrganization,
  useOrganizations,
  useRefresh,
} from './queries'

afterEach(() => {
  vi.useRealTimers()
})

function load<T>(hook: () => T, answers: Answers) {
  const api = stubApi(answers)
  const client = createQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { ...api, ...renderHook(hook, { wrapper }) }
}

const gets = (requests: { method: string; path: string }[]) =>
  requests.filter(({ method }) => method === 'GET').map(({ path }) => path)

test('each list and record loads from its own address', async () => {
  const { result, requests } = load(
    () => [
      useDashboard(),
      useOrganizations(),
      useContacts(),
      useDeals(),
      useOrganization(1),
      useContact('2'),
      useDeal(3),
    ],
    {
      'GET dashboard': { open_pipeline: 0 },
      'GET organizations': [],
      'GET contacts': [],
      'GET deals': [],
      'GET organizations/1': { id: 1 },
      'GET contacts/2': { id: 2 },
      'GET deals/3': { id: 3 },
    },
  )
  await waitFor(() => expect(result.current.every((query) => query.isSuccess)).toBe(true))
  expect(result.current.map((query) => query.data)).toEqual([
    { open_pipeline: 0 },
    [],
    [],
    [],
    { id: 1 },
    { id: 2 },
    { id: 3 },
  ])
  expect(gets(requests).sort()).toEqual([
    'contacts',
    'contacts/2',
    'dashboard',
    'deals',
    'deals/3',
    'organizations',
    'organizations/1',
  ])
})

test('a load that fails is tried again for a few seconds, then gives up', async () => {
  vi.useFakeTimers()
  const { result, requests } = load(() => useDeals(), { 'GET deals': new Reply(500) })
  await act(() => vi.advanceTimersByTimeAsync(3_000))
  expect(result.current.isError).toBe(false)
  await act(() => vi.advanceTimersByTimeAsync(2_000))
  expect(result.current.isError).toBe(true)
  expect(requests).toHaveLength(6)
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(requests).toHaveLength(6)
})

test('a load that fails at first shows what it loaded once the server is up', async () => {
  vi.useFakeTimers()
  let up = false
  const { result, requests } = load(() => useDeals(), {
    'GET deals': () => (up ? [] : new Reply(500)),
  })
  await act(() => vi.advanceTimersByTimeAsync(1_000))
  up = true
  await act(() => vi.advanceTimersByTimeAsync(1_000))
  expect(result.current.data).toEqual([])
  expect(requests.length).toBeGreaterThan(1)
})

test('a record that no longer exists is not tried again', async () => {
  vi.useFakeTimers()
  const { result, requests } = load(() => useDeal(3), { 'GET deals/3': new Reply(404) })
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(result.current.isError).toBe(true)
  expect(result.current.error?.message).toBe('This record no longer exists')
  expect(requests).toHaveLength(1)
})

test('a load refused for want of a sign-in is not tried again', async () => {
  vi.useFakeTimers()
  const { result, requests } = load(() => useDeals(), { 'GET deals': new Reply(401) })
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(result.current.error?.message).toBe('Sign in to carry on')
  expect(requests).toHaveLength(1)
})

const loaded = {
  'GET dashboard': {},
  'GET deals': [],
  'GET deals/3': { id: 3 },
  'GET deals/4': { id: 4 },
  'GET contacts/3': { id: 3 },
}

const useEverything = (id: number | string) => [
  useDashboard(),
  useDeals(),
  useDeal(id),
  useDeal(4),
  useContact(3),
]

test('a change refreshes everything that is loaded', async () => {
  const { result, requests } = load(
    () => ({ loads: useEverything(3), refresh: useRefresh() }),
    loaded,
  )
  await waitFor(() => expect(result.current.loads.every((query) => query.isSuccess)).toBe(true))
  requests.length = 0
  await act(() => result.current.refresh())
  expect(gets(requests).sort()).toEqual(['contacts/3', 'dashboard', 'deals', 'deals/3', 'deals/4'])
})

test.each([3, '3'])(
  "deleting a record refreshes everything except the deleted record's own page (id %o)",
  async (id) => {
    const { result, requests } = load(() => ({ loads: useEverything(id), remove: useDelete() }), {
      ...loaded,
      'DELETE deals/3': undefined,
    })
    await waitFor(() => expect(result.current.loads.every((query) => query.isSuccess)).toBe(true))
    requests.length = 0
    await act(() => result.current.remove('deals', 3))
    expect(requests[0]).toEqual({ method: 'DELETE', path: 'deals/3', body: undefined })
    // The contact with the same number is another record, so it's refreshed.
    expect(gets(requests).sort()).toEqual(['contacts/3', 'dashboard', 'deals', 'deals/4'])
  },
)

test('a delete that fails refreshes nothing, and says why', async () => {
  const { result, requests } = load(() => ({ loads: useEverything(3), remove: useDelete() }), {
    ...loaded,
    'DELETE deals/3': new Reply(500),
  })
  await waitFor(() => expect(result.current.loads.every((query) => query.isSuccess)).toBe(true))
  requests.length = 0
  await act(() =>
    expect(result.current.remove('deals', 3)).rejects.toThrow("Accountable isn't responding"),
  )
  expect(gets(requests)).toEqual([])
})
