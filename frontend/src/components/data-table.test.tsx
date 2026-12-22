import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import { type Column, DataTable } from './data-table'
import { dealColumns } from '../pages/deal-columns'
import { makeDeal } from '../lib/testing'
import { MemoryRouter } from 'react-router'
import type { Status } from '../lib/types'

type Person = { id: number; name: string; status: Status; phone: string | null; deals: number }

const people: Person[] = [
  { id: 1, name: 'Joel Friedman', status: 'Customer', phone: null, deals: 10 },
  { id: 2, name: 'ada reyes', status: 'Lead', phone: '555 0102', deals: 2 },
  { id: 3, name: 'Beatriz Lugo', status: 'Lead', phone: '555 0101', deals: 0 },
  { id: 4, name: 'Nils Brandt', status: 'Qualified', phone: '', deals: 1 },
]

const columns: Column<Person>[] = [
  { id: 'name', header: 'Name', value: (person) => person.name },
  { id: 'status', header: 'Status', value: (person) => person.status },
  { id: 'phone', header: 'Phone', value: (person) => person.phone },
  { id: 'deals', header: 'Deals', value: (person) => person.deals, number: true },
]

const table = (rows = people) => (
  <DataTable
    name="contacts"
    title="Contacts"
    nouns={['contact', 'contacts']}
    empty="Leads and customers go here."
    rows={rows}
    columns={columns}
    initialSort={['name']}
    filter={{
      label: 'Status',
      value: (person) => person.status,
      options: [
        { label: 'All', value: null },
        { label: 'Leads', value: 'Lead' },
        { label: 'Customers', value: 'Customer' },
      ],
    }}
    onAdd={() => {}}
    onEdit={() => {}}
    onDelete={() => {}}
  />
)

const firstColumn = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]!.textContent)

const heading = (name: string) => screen.getByRole('columnheader', { name })
const sortBy = (name: string) => userEvent.click(within(heading(name)).getByRole('button'))
const search = () => screen.getByRole('searchbox', { name: 'Search contacts' })

test('it starts sorted, ignoring capitals', () => {
  render(table())
  expect(firstColumn()).toEqual(['ada reyes', 'Beatriz Lugo', 'Joel Friedman', 'Nils Brandt'])
  expect(heading('Name').getAttribute('aria-sort')).toBe('ascending')
  expect(heading('Phone').getAttribute('aria-sort')).toBe('none')
})

test('search ignores capitals and matches any column', async () => {
  render(table())
  await userEvent.type(search(), 'ADA')
  expect(firstColumn()).toEqual(['ada reyes'])
  await userEvent.clear(search())
  await userEvent.type(search(), ' 0101 ')
  expect(firstColumn()).toEqual(['Beatriz Lugo'])
  await userEvent.clear(search())
  await userEvent.type(search(), 'custom')
  expect(firstColumn()).toEqual(['Joel Friedman'])
})

test('empty values come last both ways', async () => {
  render(table())
  await sortBy('Phone')
  expect(firstColumn().slice(0, 2)).toEqual(['Beatriz Lugo', 'ada reyes'])
  await sortBy('Phone')
  expect(heading('Phone').getAttribute('aria-sort')).toBe('descending')
  expect(firstColumn().slice(0, 2)).toEqual(['ada reyes', 'Beatriz Lugo'])
})

test('numbers sort as numbers, and zero is not empty', async () => {
  render(table())
  await sortBy('Deals')
  expect(firstColumn()).toEqual(['Beatriz Lugo', 'Nils Brandt', 'ada reyes', 'Joel Friedman'])
  await sortBy('Deals')
  expect(firstColumn()).toEqual(['Joel Friedman', 'ada reyes', 'Nils Brandt', 'Beatriz Lugo'])
})

test('the filter shows how many are in each choice', async () => {
  render(table())
  const filter = screen.getByRole('group', { name: 'Status' })
  expect(
    within(filter)
      .getAllByRole('button')
      .map((button) => button.textContent),
  ).toEqual(['All 4', 'Leads 2', 'Customers 1'])
  await userEvent.click(within(filter).getByRole('button', { name: 'Leads 2' }))
  expect(firstColumn()).toEqual(['ada reyes', 'Beatriz Lugo'])
})

test('coming back finds the search, sort and filter as they were', async () => {
  const { unmount } = render(table())
  await userEvent.type(search(), 'a')
  await sortBy('Name')
  await userEvent.click(screen.getByRole('button', { name: 'Leads 2' }))
  unmount()

  render(table())
  expect((search() as HTMLInputElement).value).toBe('a')
  expect(heading('Name').getAttribute('aria-sort')).toBe('descending')
  expect(screen.getByRole('button', { name: 'Leads 2' }).getAttribute('aria-pressed')).toBe('true')
  expect(firstColumn()).toEqual(['Beatriz Lugo', 'ada reyes'])
})

test('no matches says so, and can be cleared', async () => {
  render(table())
  await userEvent.type(search(), 'smith')
  expect(screen.getByText("No contacts match 'smith'")).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Clear search and filter' }))
  expect(firstColumn()).toHaveLength(4)
})

test('with nothing there yet, it says what goes here', () => {
  render(table([]))
  expect(screen.getByText('Leads and customers go here.')).toBeTruthy()
  expect(screen.getAllByRole('button', { name: 'Add contact' }).length).toBeGreaterThan(0)
  expect(screen.queryByRole('table')).toBeNull()
})

test('deals sort by stage in pipeline order, then by close date', async () => {
  const deals = [
    makeDeal({ id: 1, name: 'Won', stage: 'Won' }),
    makeDeal({ id: 2, name: 'New, later', stage: 'New', close_date: '2027-05-01' }),
    makeDeal({ id: 3, name: 'Lost', stage: 'Lost' }),
    makeDeal({ id: 4, name: 'New, sooner', stage: 'New', close_date: '2027-04-01' }),
    makeDeal({ id: 5, name: 'Negotiation', stage: 'Negotiation' }),
    makeDeal({ id: 6, name: 'Proposal', stage: 'Proposal', value: 64_000 }),
    makeDeal({ id: 7, name: 'Qualified', stage: 'Qualified' }),
  ]
  render(
    <MemoryRouter>
      <DataTable
        name="deals"
        title="Deals"
        nouns={['deal', 'deals']}
        empty=""
        rows={deals}
        columns={dealColumns}
        initialSort={['stage']}
        onAdd={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    </MemoryRouter>,
  )
  const inOrder = [
    'New, sooner',
    'New, later',
    'Qualified',
    'Proposal',
    'Negotiation',
    'Won',
    'Lost',
  ]
  expect(firstColumn()).toEqual(inOrder)
  await userEvent.type(screen.getByRole('searchbox'), '$64,000')
  expect(firstColumn()).toEqual(['Proposal'])
  await userEvent.clear(screen.getByRole('searchbox'))
  await userEvent.type(screen.getByRole('searchbox'), '64000')
  expect(firstColumn()).toEqual(['Proposal'])
})

test('a deal with no organization or contact has empty cells, not empty links', () => {
  render(
    <MemoryRouter>
      <DataTable
        name="deals"
        title="Deals"
        nouns={['deal', 'deals']}
        empty=""
        rows={[makeDeal()]}
        columns={dealColumns}
        initialSort={['stage']}
        onAdd={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    </MemoryRouter>,
  )
  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Lighting controls'])
})

test('Edit and Delete act on their own row', async () => {
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  render(
    <DataTable
      name="contacts"
      title="Contacts"
      nouns={['contact', 'contacts']}
      empty=""
      rows={people}
      columns={columns}
      initialSort={['name']}
      onAdd={() => {}}
      onEdit={onEdit}
      onDelete={onDelete}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Edit Nils Brandt' }))
  expect(onEdit).toHaveBeenCalledExactlyOnceWith(people[3])
  await userEvent.click(screen.getByRole('button', { name: 'Delete ada reyes' }))
  expect(onDelete).toHaveBeenCalledExactlyOnceWith(people[1])
})

test('a filter with nothing in it says so, and can be cleared', async () => {
  render(table(people.filter(({ status }) => status !== 'Customer')))
  await userEvent.click(screen.getByRole('button', { name: 'Customers 0' }))
  expect(screen.getByText('No contacts match this filter')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Clear search and filter' }))
  expect(firstColumn()).toHaveLength(3)
})

test('with no filter, only the search is offered to clear', async () => {
  render(
    <DataTable
      name="contacts"
      title="Contacts"
      nouns={['contact', 'contacts']}
      empty=""
      rows={people}
      columns={columns}
      initialSort={['name']}
      onAdd={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
    />,
  )
  await userEvent.type(search(), 'smith')
  await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(firstColumn()).toHaveLength(4)
})

describe('a record that was just saved', () => {
  const withSaved = (saved: { id: number } | null, rows = people) => (
    <DataTable
      name="contacts"
      title="Contacts"
      nouns={['contact', 'contacts']}
      empty=""
      rows={rows}
      columns={columns}
      initialSort={['name']}
      filter={{
        label: 'Status',
        value: (person) => person.status,
        options: [
          { label: 'All', value: null },
          { label: 'Leads', value: 'Lead' },
        ],
      }}
      onAdd={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      saved={saved}
    />
  )

  test('is brought into view, once', () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView')
    const saved = { id: 3 }
    const { rerender } = render(withSaved(saved))
    expect(scrolled).toHaveBeenCalledOnce()
    expect(scrolled.mock.contexts[0]).toBe(screen.getByText('Beatriz Lugo').closest('tr'))
    rerender(withSaved(saved))
    expect(scrolled).toHaveBeenCalledOnce()
  })

  test('is shown even when the search and filter would hide it', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView')
    const { rerender } = render(withSaved(null))
    await userEvent.type(search(), 'ada')
    await userEvent.click(screen.getByRole('button', { name: 'Leads 2' }))
    expect(firstColumn()).toEqual(['ada reyes'])

    rerender(withSaved({ id: 1 }))
    expect((search() as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('button', { name: 'All 4' }).getAttribute('aria-pressed')).toBe('true')
    expect(firstColumn()).toHaveLength(4)
    expect(scrolled.mock.contexts[0]).toBe(screen.getByText('Joel Friedman').closest('tr'))
  })

  test('is not looked for until it is in the list', () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView')
    const saved = { id: 5 }
    const { rerender } = render(withSaved(saved))
    expect(scrolled).not.toHaveBeenCalled()
    const newcomer: Person = { id: 5, name: 'Mara Quint', status: 'Lead', phone: null, deals: 0 }
    rerender(withSaved(saved, [...people, newcomer]))
    expect(scrolled).toHaveBeenCalledOnce()
  })
})
