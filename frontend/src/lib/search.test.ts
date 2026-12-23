import { expect, test } from 'vitest'
import { makeContact, makeOrganization } from '../pages/testing'
import { searchRecords } from './search'
import { makeDeal } from './testing'

const none = { organizations: [], contacts: [], deals: [] }
const orgs = (...names: string[]) => names.map((name, at) => makeOrganization({ id: at + 1, name }))

const names = (found: ReturnType<typeof searchRecords>, at = 0) =>
  found[at]!.shown.map((result) => result.name)

test('part of a name is found, whatever the capitals', () => {
  const lists = { ...none, organizations: orgs('Vantry Logistics', 'Marlowe Freight') }
  expect(names(searchRecords(lists, 'vant'))).toEqual(['Vantry Logistics'])
  expect(names(searchRecords(lists, 'VANT'))).toEqual(['Vantry Logistics'])
  expect(names(searchRecords(lists, 'try Log'))).toEqual(['Vantry Logistics'])
})

test('letters beyond ASCII match too', () => {
  const lists = { ...none, organizations: orgs('Ålborg Shipping') }
  expect(names(searchRecords(lists, 'ålb'))).toEqual(['Ålborg Shipping'])
  expect(names(searchRecords(lists, 'ÅLB'))).toEqual(['Ålborg Shipping'])
})

test('nothing typed finds nothing', () => {
  const lists = { ...none, organizations: orgs('Vantry Logistics') }
  expect(searchRecords(lists, '')).toEqual([])
  expect(searchRecords(lists, '   ')).toEqual([])
})

test('names that start with the text come first, then alphabetical order', () => {
  const lists = {
    ...none,
    organizations: orgs('Zeta Port', 'Port Alpha', 'Alpha Port', 'Port Beta'),
  }
  expect(names(searchRecords(lists, 'port'))).toEqual([
    'Port Alpha',
    'Port Beta',
    'Alpha Port',
    'Zeta Port',
  ])
})

test('a group shows five and keeps the rest, and the groups come in order', () => {
  const lists = {
    organizations: orgs('Acme 1', 'Acme 2', 'Acme 3', 'Acme 4', 'Acme 5', 'Acme 6', 'Acme 7'),
    contacts: [makeContact({ id: 1, name: 'Acme Person' })],
    deals: [makeDeal({ id: 1, name: 'Acme deal' })],
  }
  const found = searchRecords(lists, 'acme')
  expect(found.map((group) => group.heading)).toEqual(['Organizations', 'Contacts', 'Deals'])
  expect(found[0]!.shown).toHaveLength(5)
  expect(found[0]!.hidden.map((result) => result.name)).toEqual(['Acme 6', 'Acme 7'])
})

test('a group with no matches is left out', () => {
  const lists = { ...none, deals: [makeDeal({ name: 'Lighting controls' })] }
  expect(searchRecords(lists, 'light').map((group) => group.heading)).toEqual(['Deals'])
})

test('the matched part is marked', () => {
  const lists = { ...none, organizations: orgs('Vantry Logistics') }
  const [result] = searchRecords(lists, 'TRY l')[0]!.shown
  expect(result!.parts).toEqual([
    { text: 'Van', matched: false },
    { text: 'try L', matched: true },
    { text: 'ogistics', matched: false },
  ])
})

test('only names are searched', () => {
  const lists = {
    organizations: [makeOrganization({ name: 'Acme', industry: 'Hospitality', notes: 'hotel' })],
    contacts: [
      makeContact({ name: 'Maya', email: 'hotel@example.com', organization_name: 'Hotel' }),
    ],
    deals: [makeDeal({ name: 'Lights', organization_name: 'Hotel' })],
  }
  expect(searchRecords(lists, 'hotel')).toEqual([])
})

test('each kind carries its detail', () => {
  const lists = {
    organizations: [makeOrganization({ id: 4, name: 'Vantry', industry: 'Logistics' })],
    contacts: [makeContact({ id: 5, name: 'Vance', organization_name: 'Vantry' })],
    deals: [makeDeal({ id: 6, name: 'Van fleet', organization_name: 'Vantry', stage: 'Proposal' })],
  }
  const [org, contact, deal] = searchRecords(lists, 'van').map((group) => group.shown[0]!)
  expect(org).toMatchObject({ kind: 'organizations', id: 4, detail: 'Logistics', stage: null })
  expect(contact).toMatchObject({ kind: 'contacts', id: 5, detail: 'Vantry', stage: null })
  expect(deal).toMatchObject({ kind: 'deals', id: 6, detail: 'Vantry', stage: 'Proposal' })
})
