import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { type Picked, noPick } from '../lib/validate'
import { RecordPicker } from './record-picker'

test('with no records yet, the list says a name can be typed to add one', async () => {
  function Picker() {
    const [value, setValue] = useState<Picked>(noPick)
    return <RecordPicker label="Organization" value={value} onChange={setValue} choices={[]} />
  }
  render(<Picker />)
  await userEvent.click(screen.getByRole('button'))
  expect(screen.getByRole('listbox').textContent).toBe('Type a name to add it')

  await userEvent.type(screen.getByRole('combobox', { name: 'Organization' }), 'Vantry')
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
    "Add 'Vantry'",
  ])
})
