import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ApiError, NOT_RESPONDING, NO_LONGER_EXISTS } from '../lib/api'
import { DayInput, TextInput } from './fields'
import { type FormOptions, useForm } from './use-form'

type Values = { name: string; organization: string; close_date: string }

const initial: Values = { name: 'Lighting controls', organization: '', close_date: '2027-01-08' }

function renderDealForm(options: Partial<FormOptions<Values>> = {}) {
  return renderHook(() =>
    useForm<Values>({
      initial,
      check: () => ({}),
      save: vi.fn().mockResolvedValue({}),
      onSaved: vi.fn(),
      ...options,
    }),
  )
}

test('a field reports what it holds, and changing it counts as a change', () => {
  const { result } = renderDealForm()
  expect(result.current.changed).toBe(false)
  act(() => result.current.field('name').onChange('Lighting retrofit'))
  expect(result.current.field('name').value).toBe('Lighting retrofit')
  expect(result.current.values).toEqual({ ...initial, name: 'Lighting retrofit' })
  expect(result.current.changed).toBe(true)
  // Putting it back is no change at all.
  act(() => result.current.change({ name: 'Lighting controls' }))
  expect(result.current.changed).toBe(false)
})

test('starting again from other values clears the problems, and nothing is changed', async () => {
  const save = vi.fn().mockRejectedValue(new ApiError(422, { name: 'Enter a name' }))
  const { result } = renderDealForm({ save })
  act(() => result.current.change({ name: '' }))
  await act(() => result.current.formProps.onSubmit())
  expect(result.current.field('name').error).toBe('Enter a name')

  act(() => result.current.reset({ ...initial, name: 'Ceiling fans' }))
  expect(result.current.values.name).toBe('Ceiling fans')
  expect(result.current.field('name').error).toBeUndefined()
  expect(result.current.problem).toBeNull()
  expect(result.current.changed).toBe(false)
})

test("the server's messages go beside the fields they're about, even under another name", async () => {
  const save = vi.fn().mockRejectedValue(
    new ApiError(422, {
      name: 'Enter a name',
      organization_id: 'That organization no longer exists',
    }),
  )
  const onSaved = vi.fn()
  const { result } = renderDealForm({ save, onSaved })
  await act(() => result.current.formProps.onSubmit())
  expect(result.current.field('name').error).toBe('Enter a name')
  expect(result.current.field('organization').error).toBe('That organization no longer exists')
  expect(result.current.problem).toBeNull()
  expect(onSaved).not.toHaveBeenCalled()
})

test("a message about something the form doesn't show goes below it", async () => {
  const save = vi.fn().mockRejectedValue(
    new ApiError(422, {
      stage: 'Pick a stage',
      contact_id: 'That contact no longer exists',
      value: 'Enter a value',
    }),
  )
  const { result } = renderDealForm({ save })
  await act(() => result.current.formProps.onSubmit())
  expect(result.current.problem).toBe('Pick a stage. That contact no longer exists. Enter a value')
})

test.each([
  [0, NOT_RESPONDING],
  [404, NO_LONGER_EXISTS],
])('a save that fails with %i says why below the form', async (status, message) => {
  const { result } = renderDealForm({ save: vi.fn().mockRejectedValue(new ApiError(status)) })
  await act(() => result.current.formProps.onSubmit())
  expect(result.current.problem).toBe(message)
  expect(result.current.saving).toBe(false)
  expect(result.current.values).toEqual(initial)
})

test('a mistake in the app itself is not passed off as a problem with the form', async () => {
  const { result } = renderDealForm({ save: vi.fn().mockRejectedValue(new TypeError('Oops')) })
  await act(() =>
    expect(result.current.formProps.onSubmit()).rejects.toThrow(new TypeError('Oops')),
  )
  expect(result.current.problem).toBeNull()
  expect(result.current.saving).toBe(false)
})

test('a form says it is saving until the save is done', async () => {
  let finish = () => {}
  const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
  const onSaved = vi.fn()
  const { result } = renderDealForm({ save, onSaved })
  let saved: Promise<void> | undefined
  act(() => {
    saved = result.current.formProps.onSubmit()
  })
  expect(result.current.saving).toBe(true)
  await act(async () => {
    finish()
    await saved
  })
  expect(result.current.saving).toBe(false)
  expect(onSaved).toHaveBeenCalledOnce()
})

function DealForm({ save }: { save: (values: Values) => Promise<unknown> }) {
  const form = useForm<Values>({
    initial: { ...initial, close_date: '' },
    check: (values) => (values.close_date ? {} : { close_date: 'Enter a close date' }),
    save,
    onSaved: () => {},
  })
  return (
    <form {...form.formProps} aria-label="Deal">
      <TextInput label="Name" {...form.field('name')} />
      <DayInput label="Close date" {...form.field('close_date')} />
      <button type="submit">Save</button>
    </form>
  )
}

test('Enter in a date saves once, and a refusal puts the focus on what is wrong', async () => {
  const save = vi.fn().mockResolvedValue({})
  render(<DealForm save={save} />)
  await userEvent.click(screen.getByRole('spinbutton', { name: /month/ }))
  await userEvent.keyboard('{Enter}')
  expect(save).not.toHaveBeenCalled()
  await waitFor(() =>
    expect(document.activeElement?.closest('[aria-invalid="true"], [data-invalid]')).toBeTruthy(),
  )

  await userEvent.click(screen.getByRole('spinbutton', { name: /month/ }))
  await userEvent.keyboard('01082027{Enter}')
  expect(save).toHaveBeenCalledExactlyOnceWith({
    name: 'Lighting controls',
    organization: '',
    close_date: '2027-01-08',
  })
})
