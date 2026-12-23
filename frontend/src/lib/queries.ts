import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, api, isMissing } from './api'
import type {
  Contact,
  Dashboard,
  Deal,
  OpenedContact,
  OpenedDeal,
  OpenedOrganization,
  Organization,
} from './types'

const isSignedOut = (error: unknown) => error instanceof ApiError && error.status === 401

export type RecordKind = 'organizations' | 'contacts' | 'deals'

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // Tried even when the browser thinks it's offline, so a failure shows as one.
        networkMode: 'always',
        // The screen can be up before the server is, so keep trying for a few seconds. A record
        // that's gone stays gone, and a refused sign-in has already shown the sign-in screen.
        retry: (failures, error) => !isMissing(error) && !isSignedOut(error) && failures < 5,
        retryDelay: 800,
      },
      mutations: { networkMode: 'always' },
    },
  })

const useLoad = <T>(...path: (string | number)[]) =>
  useQuery({ queryKey: path, queryFn: () => api.get<T>(path.join('/')) })

export const useDashboard = () => useLoad<Dashboard>('dashboard')
export const useOrganizations = () => useLoad<Organization[]>('organizations')
export const useContacts = () => useLoad<Contact[]>('contacts')
export const useDeals = () => useLoad<Deal[]>('deals')
export const useOrganization = (id: number | string) =>
  useLoad<OpenedOrganization>('organizations', id)
export const useContact = (id: number | string) => useLoad<OpenedContact>('contacts', id)
export const useDeal = (id: number | string) => useLoad<OpenedDeal>('deals', id)

/**
 * Refreshes everything that's loaded, after any change. At this size it's instant, and no
 * screen can be left out of date.
 */
export function useRefresh() {
  const client = useQueryClient()
  return () => client.invalidateQueries()
}

/** Deletes a record, then refreshes everything except the page of the record that's gone. */
export function useDelete() {
  const client = useQueryClient()
  return async (kind: RecordKind | 'activities', id: number) => {
    await api.delete(`${kind}/${id}`)
    const isGone = ({ queryKey }: { queryKey: readonly unknown[] }) =>
      queryKey[0] === kind && String(queryKey[1]) === String(id)
    await client.invalidateQueries({ predicate: (query) => !isGone(query) })
  }
}
