import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { TextInput } from './fields'
import { FormDialog } from './form-dialog'

type Values = { name: string; website: string }

function show(save: (values: Values) => Promise<unknown>) {
  const onClose = vi.fn()
  render(
    <FormDialog<Values>
      title="Add organization"
      initial={{ name: '', website: '' }}
      check={(values) => (values.name.trim() ? {} : { name: 'Enter a name' })}
      save={save}
      onClose={onClose}
    >
      {(form) => (
        <>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a dialog moves focus into itself when it opens */}
          <TextInput label="Name" {...form.field('name')} autoFocus />
          <TextInput label="Website" {...form.field('website')} />
        </>
      )}
    </FormDialog>,
  )
  return onClose
}

const name = () => screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement
const website = () => screen.getByRole('textbox', { name: 'Website' }) as HTMLInputElement
const press = (button: string) => userEvent.click(screen.getByRole('button', { name: button }))
const problemWith = (field: HTMLElement) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join('')

test('the first field is ready to type in', () => {
  show(vi.fn())
  expect(document.activeElement).toBe(name())
})

test('a problem shows beside its field, and nothing is sent', async () => {
  const save = vi.fn()
  show(save)
  await press('Save')
  expect(problemWith(name())).toBe('Enter a name')
  expect(problemWith(website())).toBe('')
  expect(document.activeElement).toBe(name())
  expect(save).not.toHaveBeenCalled()
  await userEvent.type(name(), 'A')
  expect(problemWith(name())).toBe('')
})

test('Enter saves and closes', async () => {
  const save = vi.fn().mockResolvedValue({})
  const onClose = show(save)
  await userEvent.type(name(), 'Northside Clinic{Enter}')
  expect(save).toHaveBeenCalledExactlyOnceWith({ name: 'Northside Clinic', website: '' })
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
})

test("the server's messages show beside their fields", async () => {
  show(
    vi
      .fn()
      .mockRejectedValue(
        new ApiError(422, { website: 'Enter a web address, such as example.com' }),
      ),
  )
  await userEvent.type(name(), 'A{Enter}')
  await waitFor(() =>
    expect(problemWith(website())).toBe('Enter a web address, such as example.com'),
  )
})

test('a failed save keeps what was typed', async () => {
  const onClose = show(vi.fn().mockRejectedValue(new ApiError(0)))
  await userEvent.type(name(), 'Northside Clinic{Enter}')
  expect((await screen.findByRole('alert')).textContent).toContain("Accountable isn't responding")
  expect(name().value).toBe('Northside Clinic')
  expect(onClose).not.toHaveBeenCalled()
})

test('pressing Save twice sends one request', async () => {
  let finish: (saved: unknown) => void = () => {}
  const save = vi.fn(() => new Promise((resolve) => (finish = resolve)))
  const onClose = show(save)
  await userEvent.type(name(), 'A')
  await userEvent.dblClick(screen.getByRole('button', { name: 'Save' }))
  await userEvent.type(name(), '{Enter}')
  expect(save).toHaveBeenCalledOnce()
  await act(async () => finish({}))
  expect(onClose).toHaveBeenCalledOnce()
})

test('closing asks first only when something has changed', async () => {
  const onClose = show(vi.fn())
  await userEvent.type(name(), 'A')
  await userEvent.keyboard('{Escape}')
  expect(onClose).not.toHaveBeenCalled()
  await press('Keep editing')
  expect(name().value).toBe('A')

  await press('Cancel')
  await press('Close without saving')
  expect(onClose).toHaveBeenCalledOnce()
})

test('closing an untouched form just closes it', async () => {
  const onClose = show(vi.fn())
  await userEvent.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledOnce()
})
