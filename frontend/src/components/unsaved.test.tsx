import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Link, Outlet, createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { expect, test } from 'vitest'
import { UnsavedGuard, useUnsaved } from './unsaved'

/** A box that reports what's typed in it as unsaved, as every form does. */
function Note({ label }: { label: string }) {
  const [text, setText] = useState('')
  useUnsaved(text !== '')
  return (
    <label>
      {label}
      <input value={text} onChange={(event) => setText(event.target.value)} />
    </label>
  )
}

function NotePage() {
  const [second, setSecond] = useState(false)
  return (
    <>
      <h1>Notes</h1>
      <Note label="Note" />
      {second && <Note label="Second note" />}
      <button type="button" onClick={() => setSecond(!second)}>
        {second ? 'Remove' : 'Add'} second note
      </button>
      <Link to="/elsewhere">Elsewhere</Link>
      <Link to="/notes?sorted">Sorted</Link>
    </>
  )
}

function show() {
  const router = createMemoryRouter(
    [
      {
        element: (
          <UnsavedGuard>
            <Outlet />
          </UnsavedGuard>
        ),
        children: [
          { path: '/start', element: <h1>Start</h1> },
          { path: '/notes', element: <NotePage /> },
          { path: '/elsewhere', element: <h1>Elsewhere</h1> },
        ],
      },
    ],
    { initialEntries: ['/start', '/notes'], initialIndex: 1 },
  )
  render(<RouterProvider router={router} />)
  return router
}

const note = (label = 'Note') => screen.getByRole('textbox', { name: label }) as HTMLInputElement
const page = () => screen.getByRole('heading', { level: 1 }).textContent
const asking = () => screen.queryByRole('alertdialog', { name: 'Leave without saving?' })
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

/** Whether closing the tab now would make the browser ask first. */
function closingAsks() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

test('with nothing typed, a link just goes', async () => {
  show()
  await userEvent.click(screen.getByRole('link', { name: 'Elsewhere' }))
  expect(page()).toBe('Elsewhere')
  expect(asking()).toBeNull()
})

test('leaving with something typed asks, and Keep editing stays with it', async () => {
  show()
  await userEvent.type(note(), 'Call back on Friday')
  await userEvent.click(screen.getByRole('link', { name: 'Elsewhere' }))
  expect(asking()).not.toBeNull()
  expect(screen.getByText("What you've typed will be lost.")).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep editing' }))

  await press('Keep editing')
  expect(asking()).toBeNull()
  expect(page()).toBe('Notes')
  expect(note().value).toBe('Call back on Friday')
})

test('Leave goes where the link was going', async () => {
  show()
  await userEvent.type(note(), 'Call back on Friday')
  await userEvent.click(screen.getByRole('link', { name: 'Elsewhere' }))
  await press('Leave')
  expect(page()).toBe('Elsewhere')
  expect(asking()).toBeNull()
})

test('Escape is the same as Keep editing', async () => {
  show()
  await userEvent.type(note(), 'Call back on Friday')
  await userEvent.click(screen.getByRole('link', { name: 'Elsewhere' }))
  await userEvent.keyboard('{Escape}')
  expect(asking()).toBeNull()
  expect(page()).toBe('Notes')
})

test('the Back button asks too', async () => {
  const router = show()
  await userEvent.type(note(), 'Call back on Friday')
  await act(() => router.navigate(-1))
  expect(asking()).not.toBeNull()
  await press('Leave')
  expect(page()).toBe('Start')
})

test('staying on the same page, such as to sort it, does not ask', async () => {
  const router = show()
  await userEvent.type(note(), 'Call back on Friday')
  await userEvent.click(screen.getByRole('link', { name: 'Sorted' }))
  expect(asking()).toBeNull()
  expect(router.state.location.search).toBe('?sorted')
  expect(note().value).toBe('Call back on Friday')
})

test('replacing the page, as deleting its record does, does not ask', async () => {
  const router = show()
  await userEvent.type(note(), 'Call back on Friday')
  await act(() => router.navigate('/elsewhere', { replace: true }))
  expect(asking()).toBeNull()
  expect(page()).toBe('Elsewhere')
})

test('it asks until every form with something typed is emptied or gone', async () => {
  show()
  await press('Add second note')
  await userEvent.type(note(), 'First')
  await userEvent.type(note('Second note'), 'Second')
  await userEvent.clear(note())
  await userEvent.click(screen.getByRole('link', { name: 'Elsewhere' }))
  expect(asking()).not.toBeNull()
  await press('Keep editing')

  // A form that goes away has nothing left to lose.
  await press('Remove second note')
  await userEvent.click(screen.getByRole('link', { name: 'Elsewhere' }))
  expect(asking()).toBeNull()
  expect(page()).toBe('Elsewhere')
})

test('closing the tab asks only while something typed would be lost', async () => {
  show()
  expect(closingAsks()).toBe(false)
  await userEvent.type(note(), 'A')
  expect(closingAsks()).toBe(true)
  await userEvent.clear(note())
  expect(closingAsks()).toBe(false)
})

test('a form outside the guard can still report, and nothing asks', async () => {
  render(<Note label="Note" />)
  await userEvent.type(note(), 'A')
  expect(closingAsks()).toBe(false)
})
