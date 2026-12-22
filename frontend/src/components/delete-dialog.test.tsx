import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { DeleteDialog, deleteWords } from './delete-dialog'

const said = (...args: Parameters<typeof deleteWords>) => {
  const { question, consequence, button } = deleteWords(...args)
  return [[question, consequence].filter(Boolean).join(' '), button]
}

const organization = { name: 'Vantry Logistics', contact_count: 3, deal_count: 2 }
const contact = { name: 'Joel Friedman', activity_count: 4, deal_count: 2 }
const deal = { name: 'Lighting controls', activity_count: 6 }

test("the spec's four messages", () => {
  expect(said('organization', organization)).toEqual([
    'Delete Vantry Logistics? Its 3 contacts and 2 deals will be kept, with no organization.',
    'Delete organization',
  ])
  expect(said('contact', contact)).toEqual([
    'Delete Joel Friedman? Their 4 activities will be deleted. Their 2 deals will be kept, with no main contact.',
    'Delete contact',
  ])
  expect(said('deal', deal)).toEqual([
    'Delete Lighting controls? Its 6 activities will be deleted.',
    'Delete deal',
  ])
  expect(said('activity', { type: 'Call' })).toEqual(['Delete this call?', 'Delete call'])
})

test("parts that don't apply are left out, and one is singular", () => {
  expect(said('organization', { ...organization, contact_count: 0, deal_count: 1 })[0]).toBe(
    'Delete Vantry Logistics? Its 1 deal will be kept, with no organization.',
  )
  expect(said('organization', { ...organization, contact_count: 1, deal_count: 0 })[0]).toBe(
    'Delete Vantry Logistics? Its 1 contact will be kept, with no organization.',
  )
  expect(said('organization', { ...organization, contact_count: 0, deal_count: 0 })[0]).toBe(
    'Delete Vantry Logistics?',
  )
  expect(said('contact', { ...contact, activity_count: 1, deal_count: 1 })[0]).toBe(
    'Delete Joel Friedman? Their 1 activity will be deleted. Their 1 deal will be kept, with no main contact.',
  )
  expect(said('contact', { ...contact, activity_count: 0, deal_count: 0 })[0]).toBe(
    'Delete Joel Friedman?',
  )
  expect(said('deal', { ...deal, activity_count: 0 })[0]).toBe('Delete Lighting controls?')
  expect(said('deal', { ...deal, activity_count: 1 })[0]).toBe(
    'Delete Lighting controls? Its 1 activity will be deleted.',
  )
})

test('Cancel has the focus, and deletes nothing', async () => {
  const onDelete = vi.fn()
  const onClose = vi.fn()
  render(<DeleteDialog words={deleteWords('deal', deal)} onDelete={onDelete} onClose={onClose} />)
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
  await userEvent.keyboard('{Enter}')
  expect(onClose).toHaveBeenCalledOnce()
  expect(onDelete).not.toHaveBeenCalled()
})

test('a delete that fails says so and stays open', async () => {
  const onClose = vi.fn()
  const onDelete = vi.fn().mockRejectedValue(new ApiError(0))
  render(<DeleteDialog words={deleteWords('deal', deal)} onDelete={onDelete} onClose={onClose} />)
  await userEvent.click(screen.getByRole('button', { name: 'Delete deal' }))
  expect((await screen.findByRole('alert')).textContent).toContain("Accountable isn't responding")
  expect(onClose).not.toHaveBeenCalled()
})

test.each([
  ['the next one', 'B', 'C'],
  ['the one before, after the last', 'C', 'B'],
])('after deleting from a list, the focus goes to %s', async (_, gone, next) => {
  function List() {
    const [names, setNames] = useState(['A', 'B', 'C'])
    const [deleting, setDeleting] = useState<string | null>(null)
    return (
      <ul>
        {names.flatMap((name) => [
          <li key={`${name} moved`}>Moved, with no buttons</li>,
          <li key={name}>
            <button type="button">Edit {name}</button>
            <button type="button" onClick={() => setDeleting(name)}>
              Remove {name}
            </button>
          </li>,
        ])}
        {deleting && (
          <DeleteDialog
            words={deleteWords('deal', { name: deleting, activity_count: 0 })}
            onDelete={async () => setNames(names.filter((name) => name !== deleting))}
            onClose={() => setDeleting(null)}
          />
        )}
      </ul>
    )
  }
  render(<List />)
  await userEvent.click(screen.getByRole('button', { name: `Remove ${gone}` }))
  await userEvent.click(screen.getByRole('button', { name: 'Delete deal' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  await new Promise(requestAnimationFrame)
  expect(document.activeElement).toBe(screen.getByRole('button', { name: `Remove ${next}` }))
})
