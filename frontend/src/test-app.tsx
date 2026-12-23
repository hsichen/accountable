import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { I18nProvider } from 'react-aria-components'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { vi } from 'vitest'
import { routes } from './app'
import { createQueryClient } from './lib/queries'
import { Session, SessionProvider } from './lib/session'
import type { Person } from './lib/types'

/** A reply with its own status, such as `new Reply(422, { errors: { name: 'Enter a name' } })`. */
export class Reply {
  constructor(
    readonly status: number,
    readonly body?: unknown,
  ) {}
}

/** A request the app made, with its body already parsed. */
export type Request = { method: string; path: string; body: unknown }

/**
 * What the API answers, keyed by method and path, such as `'GET deals/3'` or `'POST deals'`.
 * A value is the body of a 200 reply. A function is called with the request, and gives a body
 * or a Reply. A request with no answer gets a 500 reply and is listed in `unanswered`.
 */
export type Answers = Record<string, unknown>

/** Stands in for the API, recording every request the app makes. */
export function stubApi(answers: Answers) {
  const requests: Request[] = []
  const unanswered: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET'
      const path = url.replace(/^\/api\//, '')
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined
      const request = { method, path, body }
      requests.push(request)
      const key = `${method} ${path}`
      if (!(key in answers)) {
        unanswered.push(key)
        return new Response(null, { status: 500 })
      }
      const answer = answers[key]
      const given = typeof answer === 'function' ? await answer(request) : answer
      const reply =
        given instanceof Reply ? given : new Reply(given === undefined ? 204 : 200, given)
      return reply.body === undefined
        ? new Response(null, { status: reply.status })
        : Response.json(reply.body, { status: reply.status })
    }),
  )
  return { requests, unanswered }
}

export const LOCAL_USER: Person = { id: 'local', name: 'Local user', email: 'local@example.com' }

/**
 * Renders the whole app at an address, as a person would see it, with the API answered by
 * `answers`. It's signed in as Local user unless `session` says otherwise. Failed loads aren't
 * retried, so a test sees a failure at once.
 */
export function renderApp(
  address: string,
  answers: Answers,
  { session = Session.signedInAs(LOCAL_USER) }: { session?: Session } = {},
) {
  const api = stubApi(answers)
  const client = createQueryClient()
  client.setDefaultOptions({
    ...client.getDefaultOptions(),
    queries: { ...client.getDefaultOptions().queries, retry: false },
  })
  const router = createMemoryRouter(routes, { initialEntries: [address] })
  const view = render(
    <I18nProvider locale="en-US">
      <SessionProvider session={session}>
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </SessionProvider>
    </I18nProvider>,
  )
  return { ...view, ...api, router, client, session }
}
