import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { currentDay, daysAgo, shortDate } from '../lib/dates'
import type { OpenedDeal } from '../lib/types'
import { Reply, type Request, renderApp } from '../test-app'
import { makeActivity, makeContact, makeOrganization, openedDeal } from './testing'

const inDays = (days: number) => currentDay().add({ days }).toString()

const lighting = openedDeal({
  name: 'Lobby lighting',
  organization_id: 1,
  organization_name: 'Harbor & Pine Hotels',
  contact_id: 1,
  contact_name: 'Maya Okafor',
  stage: 'Proposal',
  value: 64_000,
  probability: 50,
  close_date: inDays(20),
  created_at: '2026-11-02T09:15',
  timeline: [
    makeActivity({
      description: 'Sent the quote',
      about: { kind: 'deal', id: 1, name: 'Lobby lighting', organization_name: null },
    }),
  ],
})
const won = openedDeal({
  name: 'Pool lights',
  stage: 'Won',
  probability: 100,
  close_date: daysAgo(3),
})

const detail = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling!
const stage = (name: string) =>
  within(screen.getByRole('group', { name: 'Stage' })).getByRole('button', { name })

/** A deal whose stage changes as the app asks, and goes back when the change is undone. */
function changing(deal: OpenedDeal) {
  let shown = deal
  return {
    'GET deals/1': () => shown,
    'PATCH deals/1': ({ body }: Request) => {
      shown = { ...shown, ...(body as Partial<OpenedDeal>) }
      return shown
    },
    'POST deals/1/undo-move': () => {
      shown = deal
      return shown
    },
  }
}

const undoButton = () => screen.queryByRole('button', { name: 'Undo' })

test("a deal's page shows who it's with, its value, chance and details", async () => {
  renderApp('/deals/1', { 'GET deals/1': lighting })
  expect(await screen.findByRole('heading', { name: 'Lobby lighting', level: 1 })).toBeTruthy()
  expect(screen.getByText('Harbor & Pine Hotels, Maya Okafor')).toBeTruthy()

  const value = within(screen.getByRole('region', { name: 'Value' }))
  expect(value.getByText('$64,000')).toBeTruthy()
  expect(value.getByText(/likely to close/).textContent).toBe('50% likely to close')

  expect(detail('Close date').textContent).toBe(shortDate(lighting.close_date))
  expect(detail('Probability').textContent).toBe('50%')
  expect(
    within(detail('Organization') as HTMLElement)
      .getByRole('link')
      .getAttribute('href'),
  ).toBe('/organizations/1')
  expect(
    within(detail('Main contact') as HTMLElement)
      .getByRole('link')
      .getAttribute('href'),
  ).toBe('/contacts/1')
  // The added line under the name says when, so there's no Created row.
  expect(screen.queryByText('Created', { selector: 'dt' })).toBeNull()
  expect(screen.getByText(`Added by Dana Reyes, ${shortDate('2026-11-02')}`)).toBeTruthy()
  expect(
    within(screen.getByRole('region', { name: 'Timeline' })).getByText('Sent the quote'),
  ).toBeTruthy()
})

test("a closed deal says how and when it closed, and that it's with no one yet", async () => {
  renderApp('/deals/1', { 'GET deals/1': won })
  const value = within(await screen.findByRole('region', { name: 'Value' }))
  expect(value.getByText(`Won on ${shortDate(won.close_date)}`)).toBeTruthy()
  expect(detail('Organization').textContent).toBe('Not set')
  expect(detail('Main contact').textContent).toBe('Not set')
})

test('the stage path shows where the deal is, and pressing another stage moves it there', async () => {
  const { requests } = renderApp('/deals/1', changing(lighting))
  expect((await waitFor(() => stage('Proposal'))).getAttribute('aria-pressed')).toBe('true')
  expect(stage('New').getAttribute('aria-pressed')).toBe('false')

  await userEvent.click(stage('Negotiation'))
  await waitFor(() => expect(stage('Negotiation').getAttribute('aria-pressed')).toBe('true'))
  expect(requests.find(({ method }) => method === 'PATCH')?.body).toEqual({ stage: 'Negotiation' })
})

test('pressing the stage the deal is already at changes nothing', async () => {
  const { requests } = renderApp('/deals/1', { 'GET deals/1': lighting })
  await userEvent.click(await waitFor(() => stage('Proposal')))
  expect(requests.some(({ method }) => method === 'PATCH')).toBe(false)
  expect(undoButton()).toBeNull()
})

test("a stage change that's refused says why, and the deal stays where it was", async () => {
  renderApp('/deals/1', {
    'GET deals/1': lighting,
    'PATCH deals/1': new Reply(422, { errors: { stage: 'This deal is already closed' } }),
  })
  await userEvent.click(await waitFor(() => stage('Won')))
  expect((await screen.findByRole('alert')).textContent).toContain('This deal is already closed')
  expect(stage('Proposal').getAttribute('aria-pressed')).toBe('true')

  // Pressing a stage again clears the old problem.
  await userEvent.click(stage('Proposal'))
  expect(screen.queryByRole('alert')).toBeNull()
})

test('moving a closed deal back to an open stage asks for a new close date first', async () => {
  const { requests } = renderApp('/deals/1', changing(won))
  await userEvent.click(await waitFor(() => stage('Negotiation')))
  const dialog = within(await screen.findByRole('dialog', { name: 'Reopen Pool lights' }))
  expect(
    dialog.getByText(`It was won on ${shortDate(won.close_date)}.`, { exact: false }),
  ).toBeTruthy()

  const closeDate = inDays(14)
  const [year, month, day] = closeDate.split('-')
  await userEvent.click(dialog.getByRole('spinbutton', { name: /month/ }))
  await userEvent.keyboard(`${month}${day}${year}`)
  await userEvent.click(dialog.getByRole('button', { name: 'Reopen deal' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.find(({ method }) => method === 'PATCH')?.body).toEqual({
    stage: 'Negotiation',
    close_date: closeDate,
  })
  await waitFor(() => expect(stage('Negotiation').getAttribute('aria-pressed')).toBe('true'))
  expect(screen.getByText('Moved Pool lights to Negotiation')).toBeTruthy()
})

test('closing the reopen dialog leaves the deal closed', async () => {
  const { requests } = renderApp('/deals/1', { 'GET deals/1': won })
  await userEvent.click(await waitFor(() => stage('New')))
  const dialog = within(await screen.findByRole('dialog', { name: 'Reopen Pool lights' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests.some(({ method }) => method === 'PATCH')).toBe(false)
  expect(stage('Won').getAttribute('aria-pressed')).toBe('true')
})

test('editing the deal opens its form with what it has', async () => {
  renderApp('/deals/1', {
    'GET deals/1': lighting,
    'GET organizations': [makeOrganization()],
    'GET contacts': [makeContact()],
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit deal' }))
  expect((form.getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe(
    'Lobby lighting',
  )
  expect((form.getByRole('textbox', { name: 'Value' }) as HTMLInputElement).value).toBe('64,000')
})

test('deleting the deal goes back to the deals', async () => {
  const { router, requests } = renderApp('/deals/1', {
    'GET deals/1': lighting,
    'DELETE deals/1': undefined,
    'GET deals': [],
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete Lobby lighting?' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Delete deal' }))

  expect(await screen.findByRole('heading', { name: 'Deals' })).toBeTruthy()
  expect(router.state.location.pathname).toBe('/deals')
  expect(requests.some(({ method, path }) => method === 'DELETE' && path === 'deals/1')).toBe(true)
})

test("a deal that doesn't exist says so, with the way to the deals", async () => {
  renderApp('/deals/9', { 'GET deals/9': new Reply(404) })
  expect(await screen.findByText('This deal no longer exists')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Go to Deals' }).getAttribute('href')).toBe('/deals')
})

test("when the deal can't be loaded, it says so", async () => {
  renderApp('/deals/1', { 'GET deals/1': new Reply(500) })
  expect((await screen.findByRole('alert')).textContent).toContain("Accountable isn't responding")
})

test('a stage change on the path can be undone, and the focus goes to the stage it went back to', async () => {
  const { requests } = renderApp('/deals/1', changing(lighting))
  await userEvent.click(await waitFor(() => stage('Negotiation')))
  expect(await screen.findByText('Moved Lobby lighting to Negotiation')).toBeTruthy()

  await userEvent.click(undoButton()!)
  await waitFor(() => expect(stage('Proposal').getAttribute('aria-pressed')).toBe('true'))
  expect(requests.filter(({ method }) => method === 'POST').map(({ path }) => path)).toEqual([
    'deals/1/undo-move',
  ])
  expect(document.activeElement).toBe(stage('Proposal'))
  expect(undoButton()).toBeNull()
})
