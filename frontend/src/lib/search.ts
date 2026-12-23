import type { RecordKind } from './queries'
import type { Stage } from './stages'
import type { Contact, Deal, Organization } from './types'

/** A piece of a name, marked when it's what was typed. */
export type Part = { text: string; matched: boolean }

export type Result = {
  kind: RecordKind
  id: number
  name: string
  parts: Part[]
  /** What tells two records with the same name apart. */
  detail: string | null
  /** Only a deal has one, which is shown in words with its color. */
  stage: Stage | null
}

/** What a group shows at first, and what "Show all" adds. */
export type Group = { kind: RecordKind; heading: string; shown: Result[]; hidden: Result[] }

export type Lists = { organizations: Organization[]; contacts: Contact[]; deals: Deal[] }

const SHOWN = 5

const lower = (text: string) => text.toLocaleLowerCase('en-US')

/**
 * Where the typed text sits in a name, as positions in the name itself. Lower-casing can change
 * a letter's length, so each lower-cased unit remembers which letter it came from.
 */
function findIn(name: string, typed: string): [number, number] | null {
  let folded = ''
  const from: number[] = []
  let at = 0
  for (const letter of name) {
    const small = lower(letter)
    folded += small
    for (let i = 0; i < small.length; i++) from.push(at)
    at += letter.length
  }
  const start = folded.indexOf(typed)
  if (start < 0) return null
  const last = start + typed.length - 1
  const lastLetter = String.fromCodePoint(name.codePointAt(from[last]!)!)
  return [from[start]!, from[last]! + lastLetter.length]
}

const markParts = (name: string, [start, end]: [number, number]): Part[] =>
  [
    { text: name.slice(0, start), matched: false },
    { text: name.slice(start, end), matched: true },
    { text: name.slice(end), matched: false },
  ].filter((part) => part.text)

type Found = { result: Result; start: number }

function find(typed: string, record: Pick<Result, 'kind' | 'id' | 'name' | 'detail' | 'stage'>) {
  const range = findIn(record.name, typed)
  if (!range) return []
  return [{ result: { ...record, parts: markParts(record.name, range) }, start: range[0] }]
}

function inOrder(found: Found[]): Result[] {
  const byName = (a: Found, b: Found) => a.result.name.localeCompare(b.result.name, 'en-US')
  const starts = found.filter(({ start }) => start === 0).sort(byName)
  const inside = found.filter(({ start }) => start > 0).sort(byName)
  return [...starts, ...inside].map(({ result }) => result)
}

function group(kind: RecordKind, heading: string, found: Found[]): Group[] {
  const results = inOrder(found)
  if (!results.length) return []
  return [{ kind, heading, shown: results.slice(0, SHOWN), hidden: results.slice(SHOWN) }]
}

/** The groups of records whose name has the typed text in it, as the search box lists them. */
export function searchRecords(lists: Lists, text: string): Group[] {
  const typed = lower(text.trim())
  if (!typed) return []
  const organizations = lists.organizations.flatMap(({ id, name, industry }) =>
    find(typed, { kind: 'organizations', id, name, detail: industry, stage: null }),
  )
  const contacts = lists.contacts.flatMap(({ id, name, organization_name }) =>
    find(typed, { kind: 'contacts', id, name, detail: organization_name, stage: null }),
  )
  const deals = lists.deals.flatMap(({ id, name, organization_name, stage }) =>
    find(typed, { kind: 'deals', id, name, detail: organization_name, stage }),
  )
  return [
    ...group('organizations', 'Organizations', organizations),
    ...group('contacts', 'Contacts', contacts),
    ...group('deals', 'Deals', deals),
  ]
}
