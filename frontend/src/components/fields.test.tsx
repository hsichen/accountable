import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { type Picked, UNFINISHED, noPick } from '../lib/validate'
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

describe('a date that is only partly filled in', () => {
  const reported = vi.fn()

  function Day({ initial = '' }: { initial?: string }) {
    const [value, setValue] = useState(initial)
    reported(value)
    return (
      <>
        <DayInput label="Follow-up date" value={value} onChange={setValue} canClear />
        <button onClick={() => setValue(initial)}>Put back</button>
      </>
    )
  }

  const part = (name: string) => screen.getByRole('spinbutton', { name: new RegExp(name) })
  const shown = () => ['month', 'day', 'year'].map((name) => part(name).textContent).join('/')
  const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

  test('is reported as unfinished until the year is typed', async () => {
    render(<Day />)
    await userEvent.click(part('month'))
    await userEvent.keyboard('1228')
    expect(reported).toHaveBeenLastCalledWith(UNFINISHED)
    expect(shown()).toBe('12/28/yyyy')
    await userEvent.keyboard('2026')
    expect(reported).toHaveBeenLastCalledWith('2026-12-28')
  })

  test('is not taken for the date that was there before', async () => {
    render(<Day initial="2027-01-05" />)
    await userEvent.click(part('day'))
    await userEvent.keyboard('{Backspace}')
    expect(reported).toHaveBeenLastCalledWith(UNFINISHED)
    expect(shown()).toBe('1/dd/2027')
    // Typing the same day again makes it whole, though the date itself never changed.
    await userEvent.keyboard('5')
    expect(reported).toHaveBeenLastCalledWith('2027-01-05')
  })

  test('is empty again once every part is deleted', async () => {
    render(<Day />)
    await userEvent.click(part('month'))
    await userEvent.keyboard('5')
    expect(reported).toHaveBeenLastCalledWith(UNFINISHED)
    await userEvent.click(part('month'))
    await userEvent.keyboard('{Backspace}')
    expect(reported).toHaveBeenLastCalledWith('')
  })

  test('can be cleared, or put back to what it was', async () => {
    const { unmount } = render(<Day />)
    await userEvent.click(part('month'))
    await userEvent.keyboard('1228')
    await press('Clear follow-up date')
    expect(reported).toHaveBeenLastCalledWith('')
    expect(shown()).toBe('mm/dd/yyyy')
    unmount()

    render(<Day initial="2027-01-05" />)
    await userEvent.click(part('day'))
    await userEvent.keyboard('{Backspace}')
    await press('Put back')
    expect(reported).toHaveBeenLastCalledWith('2027-01-05')
    expect(shown()).toBe('1/5/2027')
  })

  test('a day the month does not have is unfinished too', async () => {
    render(<Day initial="2027-02-15" />)
    await userEvent.click(part('day'))
    await userEvent.keyboard('30')
    expect(shown()).toBe('2/30/2027')
    expect(reported).toHaveBeenLastCalledWith(UNFINISHED)
    await userEvent.tab()
    await userEvent.tab()
    await userEvent.tab()
    expect(shown()).toBe('2/28/2027')
    expect(reported).toHaveBeenLastCalledWith('2027-02-28')
  })
})
