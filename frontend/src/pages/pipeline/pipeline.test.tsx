import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { STAGES, type Stage } from '../../lib/stages'
import { makeDeal } from '../../lib/testing'
import type { Deal } from '../../lib/types'
import { type Answers, Reply, renderApp } from '../../test-app'
import { computer } from '../../test-computer'

/**
 * jsdom has no layout, so the columns are laid out side by side, 200px apart, with their cards
 * 100px apart from 150px down. The copy of a card that follows the pointer starts on the card.
 */
function layOut(element: Element): DOMRect {
  const dragged = element.closest('[data-dragged]')
  if (dragged) {
    const name = dragged.querySelector('strong')?.textContent
    const card = [...document.querySelectorAll('[data-deal]')].find(
      (each) => each.querySelector('strong')?.textContent === name,
    )
    return card ? layOut(card) : new DOMRect()
  }
  const column = element.closest('[data-stage]')
  if (!column) return new DOMRect()
  const left = STAGES.indexOf(column.getAttribute('data-stage') as Stage) * 200
  const place = element.closest('li')
  if (!place) return new DOMRect(left, 150, 180, 1000)
  const row = [...place.parentElement!.children].indexOf(place)
  return new DOMRect(left + 10, 150 + row * 100, 160, 80)
}

const animate = vi.fn()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T10:00'))
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return layOut(this)
  })
  animate.mockReset()
  Element.prototype.animate = animate
})

afterEach(async () => {
  vi.useRealTimers()
  // After a pointer drag, dnd-kit stops the click that ends it with a listener on the document,
  // and takes it off 50ms after the drop. The listener is one shared function, so taking it off
  // late would take off the next test's too, and its drop would open the deal. Wait it out.
  await new Promise((resolve) => setTimeout(resolve, 60))
})

// New holds Lobby lights, Car park and Stairwells. Qualified holds Brewhouse. Won holds Atrium.
const deals = [
  makeDeal({ id: 1, name: 'Lobby lights', position: 0, value: 1000, close_date: '2026-12-10' }),
  makeDeal({
    id: 2,
    name: 'Car park',
    position: 1,
    value: 2000,
    organization_name: 'Marlowe Freight',
  }),
  makeDeal({ id: 3, name: 'Stairwells', position: 2, value: 3000 }),
  makeDeal({ id: 4, name: 'Brewhouse', stage: 'Qualified', probability: 25, value: 4000 }),
  makeDeal({
    id: 5,
    name: 'Atrium',
    stage: 'Won',
    probability: 100,
    value: 5000,
    close_date: '2026-12-03',
  }),
  makeDeal({
    id: 6,
    name: 'Old warehouse',
    stage: 'Lost',
    probability: 0,
    value: 6000,
    close_date: '2026-08-01',
  }),
]

function renderBoard(answers: Answers = {}) {
  const view = renderApp('/pipeline', { 'GET deals': deals, ...answers })
  return { ...view, posted: () => view.requests.filter(({ method }) => method === 'POST') }
}

/** A server whose deal changes as `after` says once its move is saved. */
function movingServer(id: number, after: Partial<Deal>) {
  let saved = deals
  return {
    'GET deals': () => saved,
    [`POST deals/${id}/move`]: () => {
      saved = deals.map((deal) => (deal.id === id ? { ...deal, ...after } : deal))
      return { ...saved.find((deal) => deal.id === id), timeline: [] }
    },
  }
}

// A dialog hides the board from the accessibility tree, so a test can ask to see behind it.
const column = (stage: Stage, hidden = false) => screen.getByRole('region', { name: stage, hidden })
const cardsIn = (stage: Stage, hidden = false) =>
  within(column(stage, hidden))
    .queryAllByRole('link', { hidden })
    .map((card) => card.querySelector('strong')!.textContent)
const card = (name: string, hidden = false) =>
  screen.getByRole('link', { name: new RegExp(`^${name}`), hidden })
const said = (text: string) =>
  expect([...document.querySelectorAll('[aria-live]')].map((each) => each.textContent)).toContain(
    text,
  )

/**
 * Picks a card up with Space, presses the keys, and drops it with Space. Before the drop, a
 * screen reader hears where it would land.
 */
async function moveByKeyboard(name: string, keys: string, heard?: string) {
  await screen.findByRole('heading', { name: 'Pipeline' })
  card(name).focus()
  await userEvent.keyboard('[Space]')
  await userEvent.keyboard(keys)
  if (heard) said(heard)
  await userEvent.keyboard('[Space]')
  said(`Dropped ${name}`)
}

test('each stage has a column of its deals, with what they add up to', async () => {
  renderBoard()
  await screen.findByRole('heading', { name: 'Pipeline' })

  expect(screen.getByText('Open pipeline').nextElementSibling!.textContent).toBe('$10,000')
  expect(screen.getByText('Expected revenue').nextElementSibling!.textContent).toBe('$1,600')

  expect(STAGES.map((stage) => within(column(stage)).getByRole('heading').textContent)).toEqual([
    'New 3',
    'Qualified 1',
    'Proposal 0',
    'Negotiation 0',
    'Won 1',
    'Lost 0',
  ])
  expect(within(column('New')).getByText('$6,000')).toBeTruthy()
  expect(within(column('New')).getByText('expected').textContent).toBe('$600 expected')
  expect(within(column('Won')).getByText('Last 90 days')).toBeTruthy()

  expect(cardsIn('New')).toEqual(['Lobby lights', 'Car park', 'Stairwells'])
  // A lost deal from more than 90 days ago is no longer on the board.
  expect(cardsIn('Lost')).toEqual([])

  expect(card('Car park').textContent).toBe('Car parkMarlowe Freight$2,00010%Jan 8')
  expect(card('Lobby lights').textContent).toBe('Lobby lights$1,00010%8 days late')
  // A won deal has no probability to show.
  expect(card('Atrium').textContent).toBe('Atrium$5,000Dec 3')
  expect(card('Car park').getAttribute('href')).toBe('/deals/2')
})

test('with no deals yet, it says where they will go and offers to add one', async () => {
  renderApp('/pipeline', { 'GET deals': [], 'GET organizations': [], 'GET contacts': [] })
  expect(await screen.findByText('Your deals go here, in a column for each stage.')).toBeTruthy()
  await userEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Add deal' }))
  expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeTruthy()
})

test("a deal added from a column's button goes in that stage", async () => {
  const added = makeDeal({
    id: 7,
    name: 'Rooftop',
    stage: 'Won',
    probability: 100,
    close_date: '2026-12-18',
  })
  let saved = deals
  const { requests } = renderApp('/pipeline', {
    'GET deals': () => saved,
    'GET organizations': [],
    'GET contacts': [],
    'POST deals': () => {
      saved = [...deals, added]
      return { ...added, timeline: [] }
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Add deal in Won' }))
  const dialog = screen.getByRole('dialog', { name: 'Add deal' })
  await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Rooftop')
  await userEvent.type(within(dialog).getByRole('textbox', { name: /Value/ }), '100')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Add deal' }))

  await waitFor(() => expect(cardsIn('Won')).toEqual(['Atrium', 'Rooftop']))
  expect(requests.find(({ method }) => method === 'POST')?.body).toMatchObject({
    name: 'Rooftop',
    stage: 'Won',
    close_date: '2026-12-18',
  })
})

test('a card moved to the next column by keyboard shows there at once, and is saved', async () => {
  const server = movingServer(2, { stage: 'Qualified', position: 1 })
  // The server waits to answer until the test says so.
  let answer = () => {}
  const { posted, requests } = renderBoard({
    ...server,
    'POST deals/2/move': () =>
      new Promise((resolve) => (answer = () => resolve(server['POST deals/2/move']!()))),
  })
  await moveByKeyboard('Car park', '{ArrowRight}', 'Qualified, at the end')

  expect(cardsIn('Qualified')).toEqual(['Brewhouse', 'Car park'])
  expect(cardsIn('New')).toEqual(['Lobby lights', 'Stairwells'])
  expect(posted()).toEqual([
    { method: 'POST', path: 'deals/2/move', body: { stage: 'Qualified', before_id: null } },
  ])
  // It keeps the focus in its new place, so the next move can start from there.
  expect(document.activeElement).toBe(card('Car park'))

  answer()
  // Once saved, the board is loaded again, and the card stays where it was put.
  await waitFor(() => expect(requests.filter(({ path }) => path === 'deals')).toHaveLength(2))
  await waitFor(() => expect(cardsIn('Qualified')).toEqual(['Brewhouse', 'Car park']))
})

test('a card moved beside a column with cards lands at the same height', async () => {
  const { posted } = renderBoard(movingServer(4, { stage: 'New', position: -1 }))
  await moveByKeyboard('Brewhouse', '{ArrowLeft}', 'New, before Lobby lights')
  expect(posted()[0]?.body).toEqual({ stage: 'New', before_id: 1 })
  await waitFor(() =>
    expect(cardsIn('New')).toEqual(['Brewhouse', 'Lobby lights', 'Car park', 'Stairwells']),
  )
  expect(cardsIn('Qualified')).toEqual([])
})

test('down moves a card one place at a time in its column', async () => {
  const { posted } = renderBoard(movingServer(1, { position: 1.5 }))
  await moveByKeyboard('Lobby lights', '{ArrowDown}', 'New, before Stairwells')
  expect(posted()[0]?.body).toEqual({ stage: 'New', before_id: 3 })
  await waitFor(() => expect(cardsIn('New')).toEqual(['Car park', 'Lobby lights', 'Stairwells']))
})

test('up moves a card in front of the one above it', async () => {
  const { posted } = renderBoard(movingServer(3, { position: -1 }))
  await moveByKeyboard('Stairwells', '{ArrowUp}{ArrowUp}', 'New, before Lobby lights')
  expect(posted()[0]?.body).toEqual({ stage: 'New', before_id: 1 })
  await waitFor(() => expect(cardsIn('New')).toEqual(['Stairwells', 'Lobby lights', 'Car park']))
})

test('keys that go past the edge of the board leave the card where it is', async () => {
  const { posted } = renderBoard()
  // Stairwells is already last in New, the first column, and other keys do nothing.
  await moveByKeyboard('Stairwells', '{ArrowDown}{ArrowLeft}a', 'New, at the end')
  expect(posted()).toEqual([])
  expect(cardsIn('New')).toEqual(['Lobby lights', 'Car park', 'Stairwells'])
  expect(document.activeElement).toBe(card('Stairwells'))
})

test('Escape puts a picked-up card back where it was', async () => {
  const { posted } = renderBoard()
  await screen.findByRole('heading', { name: 'Pipeline' })
  card('Car park').focus()
  await userEvent.keyboard('[Space]{ArrowRight}')
  said('Qualified, at the end')
  await userEvent.keyboard('{Escape}')
  said('Car park went back to where it was')
  expect(posted()).toEqual([])
  expect(cardsIn('New')).toEqual(['Lobby lights', 'Car park', 'Stairwells'])
  expect(document.activeElement).toBe(card('Car park'))
})

test('a move that fails to save goes back, slides there, and says why', async () => {
  const { posted, requests } = renderBoard({ 'POST deals/2/move': new Reply(500) })
  await moveByKeyboard('Car park', '{ArrowRight}')

  const problem = await screen.findByText(/^Couldn't move Car park/)
  expect(problem.textContent).toBe(
    "Couldn't move Car park, so it went back. Accountable isn't responding. Check your internet connection, then try again.",
  )
  expect(cardsIn('New')).toEqual(['Lobby lights', 'Car park', 'Stairwells'])
  expect(cardsIn('Qualified')).toEqual(['Brewhouse'])
  expect(posted()).toHaveLength(1)
  // It slides from the end of Qualified back to its place in New.
  expect(animate).toHaveBeenCalledTimes(1)
  expect(animate.mock.contexts[0]).toBe(card('Car park'))
  expect(animate.mock.calls[0]![0][0].transform).toBe('translate(200px, 0px)')
  // The board wasn't out of date, so it isn't loaded again.
  expect(requests.filter(({ path }) => path === 'deals')).toHaveLength(1)

  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByText(/^Couldn't move/)).toBeNull()
})

test('a failed move does not slide when motion is reduced', async () => {
  computer.set('(prefers-reduced-motion: reduce)', true)
  renderBoard({ 'POST deals/2/move': new Reply(500) })
  await moveByKeyboard('Car park', '{ArrowRight}')
  expect(await screen.findByText(/^Couldn't move Car park/)).toBeTruthy()
  expect(animate).not.toHaveBeenCalled()
})

test.each([
  ['no longer exists', new Reply(404), 'This record no longer exists'],
  [
    'is refused',
    new Reply(422, { errors: { stage: 'That stage is closed' } }),
    'That stage is closed',
  ],
])('when the deal %s, the board is loaded again', async (_, reply, reason) => {
  const { requests } = renderBoard({ 'POST deals/2/move': reply })
  await moveByKeyboard('Car park', '{ArrowRight}')
  expect(
    await screen.findByText(`Couldn't move Car park, so it went back. ${reason}.`),
  ).toBeTruthy()
  await waitFor(() => expect(requests.filter(({ path }) => path === 'deals')).toHaveLength(2))
})

test('a won deal moved back to an open stage asks for a new close date first', async () => {
  const { posted } = renderBoard(
    movingServer(5, { stage: 'Negotiation', probability: 75, close_date: '2027-01-15' }),
  )
  await moveByKeyboard('Atrium', '{ArrowLeft}', 'Negotiation, at the end')

  const dialog = await screen.findByRole('dialog', { name: 'Reopen Atrium' })
  expect(within(dialog).getByText(/It was won on Dec 3/)).toBeTruthy()
  // While it waits for a date it shows in its new column, without the old date.
  expect(cardsIn('Negotiation', true)).toEqual(['Atrium'])
  expect(card('Atrium', true).textContent).toBe('Atrium$5,00075%')
  expect(posted()).toEqual([])

  await userEvent.click(within(dialog).getByRole('spinbutton', { name: /month/ }))
  await userEvent.keyboard('01152027')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Reopen deal' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(posted()).toEqual([
    {
      method: 'POST',
      path: 'deals/5/move',
      body: { stage: 'Negotiation', before_id: null, close_date: '2027-01-15' },
    },
  ])
  await waitFor(() => expect(card('Atrium').textContent).toBe('Atrium$5,00075%Jan 15'))
  expect(cardsIn('Won')).toEqual([])
  expect(screen.getByText('Moved Atrium to Negotiation')).toBeTruthy()
})

test('closing the reopen dialog puts the deal back where it was', async () => {
  const { posted } = renderBoard()
  await moveByKeyboard('Atrium', '{ArrowLeft}')
  const dialog = await screen.findByRole('dialog', { name: 'Reopen Atrium' })
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('dialog')).toBeNull()
  expect(cardsIn('Won')).toEqual(['Atrium'])
  expect(cardsIn('Negotiation')).toEqual([])
  expect(posted()).toEqual([])
  expect(document.activeElement).toBe(card('Atrium'))
})

test.each([
  ['a click', () => userEvent.click(card('Car park'))],
  [
    'Enter',
    async () => {
      card('Car park').focus()
      await userEvent.keyboard('{Enter}')
    },
  ],
])('%s opens the deal', async (_, open) => {
  const { router } = renderBoard({ 'GET deals/2': { ...deals[1], timeline: [] } })
  await screen.findByRole('heading', { name: 'Pipeline' })
  await open()
  await waitFor(() => expect(router.state.location.pathname).toBe('/deals/2'))
})

/** A server that moves Car park to Qualified, and puts it back when the move is undone. */
function undoingServer(answers: Answers = {}) {
  const server = movingServer(2, { stage: 'Qualified', probability: 25, position: 1 })
  let undone = false
  return {
    ...server,
    'GET deals': () => (undone ? deals : server['GET deals']()),
    'POST deals/2/undo-move': () => {
      undone = true
      return { ...deals[1], timeline: [] }
    },
    ...answers,
  }
}

const undoButton = () => screen.queryByRole('button', { name: 'Undo' })

test('a card moved to another column can be undone, and slides back to its place', async () => {
  const { posted } = renderBoard(undoingServer())
  await moveByKeyboard('Car park', '{ArrowRight}')
  expect(await screen.findByText('Moved Car park to Qualified')).toBeTruthy()
  expect(screen.getByText('Expected revenue').nextElementSibling!.textContent).toBe('$1,900')

  await userEvent.click(undoButton()!)
  expect(posted().map(({ path }) => path)).toEqual(['deals/2/move', 'deals/2/undo-move'])
  // It slides from the end of Qualified back to its place in New, and has the focus.
  await waitFor(() => expect(cardsIn('New')).toEqual(['Lobby lights', 'Car park', 'Stairwells']))
  expect(cardsIn('Qualified')).toEqual(['Brewhouse'])
  expect(animate).toHaveBeenCalledTimes(1)
  expect(animate.mock.contexts[0]).toBe(card('Car park'))
  expect(animate.mock.calls[0]![0][0].transform).toBe('translate(200px, 0px)')
  expect(document.activeElement).toBe(card('Car park'))
  expect(screen.getByText('Expected revenue').nextElementSibling!.textContent).toBe('$1,600')
  expect(undoButton()).toBeNull()
})

test('a move within a column offers no undo', async () => {
  const { requests } = renderBoard(movingServer(1, { position: 1.5 }))
  await moveByKeyboard('Lobby lights', '{ArrowDown}')
  await waitFor(() => expect(requests.filter(({ path }) => path === 'deals')).toHaveLength(2))
  expect(undoButton()).toBeNull()
})

test('a refused undo says why, and the board is loaded again', async () => {
  const refused = {
    errors: { stage: "This deal has changed since it was moved, so the move can't be undone" },
  }
  const { requests } = renderBoard(
    undoingServer({ 'POST deals/2/undo-move': new Reply(422, refused) }),
  )
  await moveByKeyboard('Car park', '{ArrowRight}')
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  expect(
    await screen.findByText(
      "This deal has changed since it was moved, so the move can't be undone.",
    ),
  ).toBeTruthy()
  expect(cardsIn('Qualified')).toEqual(['Brewhouse', 'Car park'])
  await waitFor(() => expect(requests.filter(({ path }) => path === 'deals')).toHaveLength(3))
})

test('an undo waits for a move still being saved, so the two can’t cross', async () => {
  let answer = () => {}
  const server = undoingServer()
  const { posted } = renderBoard({
    ...server,
    'POST deals/3/move': () =>
      new Promise((resolve) => (answer = () => resolve({ ...deals[2], timeline: [] }))),
  })
  await moveByKeyboard('Car park', '{ArrowRight}')
  await screen.findByText('Moved Car park to Qualified')
  await moveByKeyboard('Stairwells', '{ArrowUp}')
  await userEvent.click(undoButton()!)
  expect(posted().map(({ path }) => path)).toEqual(['deals/2/move', 'deals/3/move'])

  answer()
  await waitFor(() =>
    expect(posted().map(({ path }) => path)).toEqual([
      'deals/2/move',
      'deals/3/move',
      'deals/2/undo-move',
    ]),
  )
})

test('a move that fails takes the place of the message about the one before', async () => {
  renderBoard(undoingServer({ 'POST deals/3/move': new Reply(500) }))
  await moveByKeyboard('Car park', '{ArrowRight}')
  await screen.findByText('Moved Car park to Qualified')
  await moveByKeyboard('Stairwells', '{ArrowRight}')
  expect(await screen.findByText(/^Couldn't move Stairwells/)).toBeTruthy()
  expect(undoButton()).toBeNull()
})

/** A server that holds each move of Car park until the test answers it, oldest first. */
function holdingServer() {
  const waiting: (() => void)[] = []
  let saved = deals
  return {
    answer: () => waiting.shift()!(),
    answers: {
      'GET deals': () => saved,
      'POST deals/2/move': ({ body }: { body: unknown }) =>
        new Promise((resolve) =>
          waiting.push(() => {
            const { stage } = body as { stage: Stage }
            saved = saved.map((deal) => (deal.id === 2 ? { ...deal, stage, position: 9 } : deal))
            resolve({ ...saved[1], timeline: [] })
          }),
        ),
    },
  }
}

test('moving a deal again takes away the message about its last move', async () => {
  const server = holdingServer()
  renderBoard(server.answers)
  await moveByKeyboard('Car park', '{ArrowRight}')
  server.answer()
  await screen.findByText('Moved Car park to Qualified')

  await moveByKeyboard('Car park', '{ArrowRight}')
  expect(undoButton()).toBeNull()
  server.answer()
  expect(await screen.findByText('Moved Car park to Proposal')).toBeTruthy()
})

test('a move saved after the same deal moved again offers no undo of its own', async () => {
  const server = holdingServer()
  renderBoard(server.answers)
  await moveByKeyboard('Car park', '{ArrowRight}')
  await moveByKeyboard('Car park', '{ArrowRight}')
  server.answer()
  // The undo would undo the second move, not this one, so it isn't offered.
  await waitFor(() => expect(cardsIn('Proposal')).toEqual(['Car park']))
  expect(undoButton()).toBeNull()
  server.answer()
  expect(await screen.findByText('Moved Car park to Proposal')).toBeTruthy()
})

// After a pointer drag, dnd-kit swallows clicks on the page for 50ms, so these come last.
test('a card dragged with the pointer lands in front of the card under it', async () => {
  const { posted } = renderBoard(movingServer(2, { stage: 'Qualified', position: -1 }))
  await screen.findByRole('heading', { name: 'Pipeline' })
  // Car park's middle is at 90, 290. Brewhouse's top half is around 290, 160.
  const user = userEvent.setup()
  await user.pointer([
    { keys: '[MouseLeft>]', target: card('Car park'), coords: { clientX: 90, clientY: 290 } },
    { coords: { clientX: 100, clientY: 290 } },
    { coords: { clientX: 290, clientY: 160 } },
  ])
  said('Qualified, before Brewhouse')
  await user.pointer({ keys: '[/MouseLeft]' })
  said('Dropped Car park')
  expect(posted()[0]?.body).toEqual({ stage: 'Qualified', before_id: 4 })
  await waitFor(() => expect(cardsIn('Qualified')).toEqual(['Car park', 'Brewhouse']))
})

test('a card dropped off the board goes back', async () => {
  const { posted } = renderBoard()
  await screen.findByRole('heading', { name: 'Pipeline' })
  const user = userEvent.setup()
  await user.pointer([
    { keys: '[MouseLeft>]', target: card('Car park'), coords: { clientX: 90, clientY: 290 } },
    { coords: { clientX: 100, clientY: 290 } },
    { coords: { clientX: 290, clientY: -100 } },
  ])
  said('Not over a column')
  await user.pointer({ keys: '[/MouseLeft]' })
  said('Car park went back to where it was')
  expect(posted()).toEqual([])
  expect(cardsIn('New')).toEqual(['Lobby lights', 'Car park', 'Stairwells'])
})
