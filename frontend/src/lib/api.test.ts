import { expect, test, vi } from 'vitest'
import { Reply, stubApi } from '../test-app'
import {
  ApiError,
  NOT_RESPONDING,
  NO_LONGER_EXISTS,
  SIGNED_OUT,
  api,
  connectSession,
  isMissing,
} from './api'

const failure = (call: Promise<unknown>) =>
  call.then(
    () => expect.unreachable('it should have failed'),
    (error: unknown) => error as ApiError,
  )

test('an answer is read as JSON', async () => {
  stubApi({ 'GET deals/3': { id: 3, name: 'Lighting controls' } })
  expect(await api.get('deals/3')).toEqual({ id: 3, name: 'Lighting controls' })
})

test('a body is sent as JSON, and a request with none sends nothing', async () => {
  connectSession({ currentToken: () => null, ended: () => {} })
  stubApi({ 'POST organizations': { id: 7 }, 'GET organizations': [] })
  await api.post('organizations', { name: 'Northside Clinic' })
  await api.get('organizations')
  const [post, get] = vi.mocked(fetch).mock.calls
  expect(post).toEqual([
    '/api/organizations',
    {
      method: 'POST',
      headers: { 'X-Time-Zone': 'America/Los_Angeles', 'Content-Type': 'application/json' },
      body: '{"name":"Northside Clinic"}',
    },
  ])
  expect(get).toEqual([
    '/api/organizations',
    { method: 'GET', headers: { 'X-Time-Zone': 'America/Los_Angeles' } },
  ])
})

test('every request carries the sign-in and the time zone', async () => {
  connectSession({ currentToken: () => 'abc', ended: () => {} })
  stubApi({ 'GET deals': [] })
  await api.get('deals')
  expect(vi.mocked(fetch).mock.calls[0]![1]!.headers).toEqual({
    'X-Time-Zone': 'America/Los_Angeles',
    Authorization: 'Bearer abc',
  })
})

test('a refused sign-in tells the session, and says to sign in', async () => {
  const ended = vi.fn()
  connectSession({ currentToken: () => 'old', ended })
  stubApi({ 'GET deals': new Reply(401, { detail: 'Sign in to carry on' }) })
  const error = await failure(api.get('deals'))
  expect(error.status).toBe(401)
  expect(error.message).toBe(SIGNED_OUT)
  expect(ended).toHaveBeenCalledOnce()
})

test('an answer with nothing in it gives nothing', async () => {
  const { requests } = stubApi({ 'DELETE deals/3': undefined })
  expect(await api.delete('deals/3')).toBeUndefined()
  expect(requests).toEqual([{ method: 'DELETE', path: 'deals/3', body: undefined }])
})

test('no answer at all says the app is not responding', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  const error = await failure(api.get('deals'))
  expect(error).toBeInstanceOf(ApiError)
  expect(error.status).toBe(0)
  expect(error.message).toBe(NOT_RESPONDING)
  expect(isMissing(error)).toBe(false)
})

test('a server error says the app is not responding', async () => {
  stubApi({ 'PATCH deals/3': new Reply(500) })
  const error = await failure(api.patch('deals/3', { stage: 'Won' }))
  expect(error.status).toBe(500)
  expect(error.message).toBe(NOT_RESPONDING)
  expect(error.errors).toEqual({})
})

test('a record that has gone says so, and counts as missing', async () => {
  stubApi({ 'GET deals/3': new Reply(404, { detail: 'Not found' }) })
  const error = await failure(api.get('deals/3'))
  expect(error.status).toBe(404)
  expect(error.message).toBe(NO_LONGER_EXISTS)
  expect(isMissing(error)).toBe(true)
})

test("a refused request gives each field's message, and all of them together", async () => {
  const errors = { name: 'Enter a name', website: 'Enter a web address, such as example.com' }
  stubApi({ 'POST organizations': new Reply(422, { errors }) })
  const error = await failure(api.post('organizations', { name: '' }))
  expect(error.status).toBe(422)
  expect(error.errors).toEqual(errors)
  expect(error.message).toBe('Enter a name. Enter a web address, such as example.com')
})

test('only an ApiError for a 404 counts as missing', () => {
  expect(isMissing(new ApiError(404))).toBe(true)
  expect(isMissing(new ApiError(422))).toBe(false)
  expect(isMissing(new Error(NO_LONGER_EXISTS))).toBe(false)
  expect(isMissing(null)).toBe(false)
})
