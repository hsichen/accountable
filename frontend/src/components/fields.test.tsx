import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { type Picked, noPick } from '../lib/validate'
import { DayInput, SuggestInput } from './fields'
import { RecordPicker } from './record-picker'

const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())

function Industry() {
  const [value, setValue] = useState('')
  return (
    <form onSubmit={onSubmit}>
      <SuggestInput label="Industry" value={value} onChange={setValue} suggestions={['Healthcare', 'Retail']} />
      <button type="submit">Save</button>
    </form>
  )
}

function Organization() {
  const [value, setValue] = useState<Picked>(noPick)
  return (
    <form onSubmit={onSubmit}>
      <RecordPicker label="Organization" value={value} onChange={setValue} choices={[{ id: 1, name: 'Healthy Foods' }]} />
      <button type="submit">Save</button>
    </form>
  )
}

test.each([
  ['a suggestion', <Industry />, 'Healthcare'],
  ['a record', <Organization />, 'Healthy Foods'],
])('Enter saves straight after picking %s', async (_, form, option) => {
  onSubmit.mockClear()
  render(form)
  await userEvent.type(screen.getByRole('combobox'), 'heal')
  await userEvent.click(screen.getByRole('option', { name: option }))
  expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe(option)
  expect(onSubmit).not.toHaveBeenCalled()
  await userEvent.keyboard('{Enter}')
  expect(onSubmit).toHaveBeenCalledOnce()
})

test.each([
  ['a suggestion', <Industry />, 'Healthcare'],
  ['a record', <Organization />, 'Healthy Foods'],
])('while %s is offered, Enter saves unless one is highlighted', async (_, form, option) => {
  onSubmit.mockClear()
  render(form)
  await userEvent.type(screen.getByRole('combobox'), 'heal')
  expect(screen.getByRole('option', { name: option })).toBeTruthy()
  await userEvent.keyboard('{Enter}')
  expect(onSubmit).toHaveBeenCalledOnce()

  await userEvent.type(screen.getByRole('combobox'), 't')
  await userEvent.keyboard('{ArrowDown}{Enter}')
  expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe(option)
  expect(onSubmit).toHaveBeenCalledOnce()
})

test.each(['typed', 'pasted'])('Enter saves after an industry is %s in full', async (how) => {
  onSubmit.mockClear()
  render(<Industry />)
  await userEvent.click(screen.getByRole('combobox'))
  if (how === 'typed') await userEvent.keyboard('Healthcare')
  else await userEvent.paste('Healthcare')
  await userEvent.keyboard('{Enter}')
  expect(onSubmit).toHaveBeenCalledOnce()
  expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Healthcare')
})

test('anything can be typed as an industry', async () => {
  render(<Industry />)
  await userEvent.type(screen.getByRole('combobox'), 'Beekeeping')
  await userEvent.tab()
  expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Beekeeping')
})

test('Enter saves from inside a date, but opens the calendar from its button', async () => {
  onSubmit.mockClear()
  render(
    <form onSubmit={onSubmit}>
      <DayInput label="Close date" value="2026-12-18" onChange={() => {}} />
      <button type="submit">Save</button>
    </form>,
  )
  await userEvent.click(screen.getByRole('spinbutton', { name: /year/ }))
  await userEvent.keyboard('{Enter}')
  expect(onSubmit).toHaveBeenCalledOnce()

  screen.getByRole('button', { name: /Calendar/ }).focus()
  await userEvent.keyboard('{Enter}')
  expect(onSubmit).toHaveBeenCalledOnce()
  expect(await screen.findByRole('grid')).toBeTruthy()
})
