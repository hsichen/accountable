import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { ApiError } from '../lib/api'
import { UndoMoveProvider, useUndoMove } from './undo-move'

// One for each test, so the pointer stays where the test last put it.
let user: UserEvent

beforeEach(() => {
  // Timers are fake, but keep moving, so clicks and typing still work.
  vi.useFakeTimers({ shouldAdvanceTime: true })
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
})

afterEach(() => {
  vi.useRealTimers()
})

/** A screen with buttons that offer an undo, as the board and the deal page do. */
function Moves({ undo }: { undo: () => Promise<unknown> }) {
  const { offer } = useUndoMove()
  return (
    <>
      <button
        onClick={() => offer({ id: 1, name: 'Lighting controls', stage: 'Negotiation', undo })}
      >
        Move it
      </button>
      <button onClick={() => offer({ id: 2, name: 'Car park', stage: 'Won', undo })}>
        Move another
      </button>
    </>
  )
}

function renderMoves(undo: () => Promise<unknown> = async () => {}) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <UndoMoveProvider>
            <Moves undo={undo} />
          </UndoMoveProvider>
        ),
      },
    ],
    { initialEntries: ['/pipeline'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const region = (how: 'polite' | 'assertive') => document.querySelector(`[aria-live="${how}"]`)!
const message = () => region('polite').textContent
const undoButton = () => screen.queryByRole('button', { name: 'Undo' })

test('after a move, a message says what moved, and Undo undoes it', async () => {
  const undo = vi.fn(async () => {})
  renderMoves(undo)
  await user.click(screen.getByRole('button', { name: 'Move it' }))

  expect(message()).toBe('Moved Lighting controls to NegotiationUndo')
  await user.click(undoButton()!)
  expect(undo).toHaveBeenCalledOnce()
  expect(message()).toBe('')
})

test('the message can be dismissed, and then nothing is undone', async () => {
  const undo = vi.fn(async () => {})
  renderMoves(undo)
  await user.click(screen.getByRole('button', { name: 'Move it' }))
  await user.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(message()).toBe('')
  expect(undo).not.toHaveBeenCalled()
})

test('the message goes after 10 seconds', async () => {
  renderMoves()
  await user.click(screen.getByRole('button', { name: 'Move it' }))
  act(() => vi.advanceTimersByTime(9_900))
  expect(undoButton()).toBeTruthy()
  act(() => vi.advanceTimersByTime(200))
  expect(undoButton()).toBeNull()
})

test('the message stays while the pointer is over it, and goes 10 seconds after it leaves', async () => {
  renderMoves()
  await user.click(screen.getByRole('button', { name: 'Move it' }))
  await user.hover(screen.getByText('Moved Lighting controls to Negotiation'))
  act(() => vi.advanceTimersByTime(30_000))
  expect(undoButton()).toBeTruthy()

  await user.hover(screen.getByRole('button', { name: 'Move it' }))
  act(() => vi.advanceTimersByTime(9_900))
  expect(undoButton()).toBeTruthy()
  act(() => vi.advanceTimersByTime(200))
  expect(undoButton()).toBeNull()
})

test('the message stays while the keyboard is in it', async () => {
  renderMoves()
  await user.click(screen.getByRole('button', { name: 'Move it' }))
  act(() => undoButton()!.focus())
  act(() => vi.advanceTimersByTime(30_000))
  expect(undoButton()).toBeTruthy()

  act(() => screen.getByRole('button', { name: 'Move it' }).focus())
  act(() => vi.advanceTimersByTime(10_100))
  expect(undoButton()).toBeNull()
})

test('a second move takes the place of the first one’s message', async () => {
  renderMoves()
  await user.click(screen.getByRole('button', { name: 'Move it' }))
  await user.click(screen.getByRole('button', { name: 'Move another' }))
  expect(message()).toBe('Moved Car park to WonUndo')
  expect(screen.getAllByRole('button', { name: 'Undo' })).toHaveLength(1)
})

test('after Undo, the focus goes back to where it was before the message', async () => {
  renderMoves()
  const moveIt = screen.getByRole('button', { name: 'Move it' })
  await user.click(moveIt)
  // Tab goes to the next button, then into the message.
  await user.tab()
  await user.tab()
  expect(document.activeElement).toBe(undoButton())
  await user.keyboard('{Enter}')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move another' }))
})

test.each([
  [
    'is refused',
    new ApiError(422, {
      stage: "This deal has changed since it was moved, so the move can't be undone",
    }),
    "This deal has changed since it was moved, so the move can't be undone.",
  ],
  [
    'fails',
    new ApiError(0),
    "Couldn't undo the move of Lighting controls. Accountable isn't responding. Check your internet connection, then try again.",
  ],
])('an undo that %s says why, with no Undo, until dismissed', async (_, error, said) => {
  renderMoves(async () => {
    throw error
  })
  await user.click(screen.getByRole('button', { name: 'Move it' }))
  await user.click(undoButton()!)

  await waitFor(() => expect(region('assertive').textContent).toBe(said))
  expect(undoButton()).toBeNull()
  act(() => vi.advanceTimersByTime(60_000))
  expect(region('assertive').textContent).toBe(said)
  await user.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(region('assertive').textContent).toBe('')
})

test('going to another screen takes the message away', async () => {
  const router = renderMoves()
  await user.click(screen.getByRole('button', { name: 'Move it' }))
  await act(() => router.navigate('/deals'))
  expect(undoButton()).toBeNull()
})
