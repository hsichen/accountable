import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { type Picked, noPick, pick } from '../lib/validate'
import { RecordPicker } from './record-picker'

const choices = [
  { id: 1, name: 'Vantry Logistics', detail: 'Logistics' },
  { id: 2, name: 'Marlowe Freight', detail: 'Logistics' },
]

let now: Picked

function Picker({ initial = noPick, choices: given = choices }) {
  const [value, setValue] = useState<Picked>(initial)
  const change = (picked: Picked) => {
    now = picked
    setValue(picked)
  }
  return <RecordPicker label="Organization" value={value} onChange={change} choices={given} />
}

const box = () => screen.getByRole('combobox', { name: 'Organization' }) as HTMLInputElement
const options = () => screen.queryAllByRole('option').map((option) => option.textContent)

test('typing part of a name finds it', async () => {
  render(<Picker />)
  await userEvent.type(box(), 'vant')
  expect(options()).toEqual(['Vantry LogisticsLogistics', "Add 'vant'"])
  await userEvent.click(screen.getByRole('option', { name: /Vantry/ }))
  expect(now).toEqual({ id: 1, text: 'Vantry Logistics', isNew: false })
  expect(box().value).toBe('Vantry Logistics')
})

test('a name that matches exactly is not offered as new', async () => {
  render(<Picker />)
  await userEvent.type(box(), 'marlowe freight')
  expect(options()).toEqual(['Marlowe FreightLogistics'])
})

test('a new name can be added, by keyboard', async () => {
  render(<Picker />)
  await userEvent.type(box(), 'Northside Clinic')
  expect(options()).toEqual(["Add 'Northside Clinic'"])
  await userEvent.keyboard('{ArrowDown}{Enter}')
  expect(now).toEqual({ id: null, text: 'Northside Clinic', isNew: true })
  expect(box().value).toBe('Northside Clinic')
})

test('typing without choosing keeps the text, but picks nothing', async () => {
  render(<Picker />)
  await userEvent.type(box(), 'North')
  await userEvent.tab()
  expect(now).toEqual({ id: null, text: 'North', isNew: false })
  expect(box().value).toBe('North')
})

test('changing or clearing the text unpicks the record', async () => {
  render(<Picker initial={pick(1, 'Vantry Logistics')} />)
  await userEvent.type(box(), '{Backspace}')
  expect(now).toEqual({ id: null, text: 'Vantry Logistic', isNew: false })
  await userEvent.clear(box())
  expect(now).toEqual(noPick)
})

test('opening the list with a record picked shows them all', async () => {
  render(<Picker initial={pick(1, 'Vantry Logistics')} />)
  await userEvent.click(screen.getByRole('button'))
  expect(options()).toHaveLength(2)
})

test('with no records yet, a name pasted in can still be added', async () => {
  render(<Picker choices={[]} />)
  await userEvent.click(box())
  await userEvent.paste('Northside Clinic')
  await userEvent.click(screen.getByRole('option', { name: "Add 'Northside Clinic'" }))
  expect(now).toEqual({ id: null, text: 'Northside Clinic', isNew: true })
})
