import { useEffect, useMemo, useState } from 'react'
import {
  Collection,
  ComboBox,
  Header,
  Input,
  ListBox,
  ListBoxItem,
  ListBoxSection,
  Popover,
} from 'react-aria-components'
import { useNavigate } from 'react-router'
import { NOT_RESPONDING } from '../lib/api'
import { useContacts, useDeals, useOrganizations } from '../lib/queries'
import { type Group, type Lists, type Result, searchRecords } from '../lib/search'
import { SearchIcon } from './icons'
import { StageLabel } from './labels'
import styles from './search-box.module.css'

const noRecords: Lists = { organizations: [], contacts: [], deals: [] }

/** The three lists once they're in, or why they aren't yet. */
type Loading = Lists | 'loading' | 'failed'

type Row = { id: string; result?: Result; hiddenCount?: number }
type Section = { id: string; heading: string; rows: Row[] }

const moreId = (kind: string) => `more/${kind}`

function toSection({ kind, heading, shown, hidden }: Group, expanded: Set<string>): Section {
  const open = expanded.has(kind)
  const results = open ? [...shown, ...hidden] : shown
  const rows: Row[] = results.map((result) => ({ id: `${kind}/${result.id}`, result }))
  if (!open && hidden.length)
    rows.push({ id: moreId(kind), hiddenCount: shown.length + hidden.length })
  return { id: kind, heading, rows }
}

/** Reads the three lists, which loads them, and hands them up. Mounted on first use. */
function LoadRecords({ onLoaded }: { onLoaded: (lists: Loading) => void }) {
  const loads = [useOrganizations(), useContacts(), useDeals()] as const
  const [{ data: organizations }, { data: contacts }, { data: deals }] = loads
  const failed = loads.some((load) => load.data === undefined && load.isError)
  useEffect(() => {
    if (organizations && contacts && deals) onLoaded({ organizations, contacts, deals })
    else onLoaded(failed ? 'failed' : 'loading')
  }, [organizations, contacts, deals, failed, onLoaded])
  return null
}

/** What the panel says when it has no results to show. */
function emptyMessage(lists: Loading, typed: string) {
  if (lists === 'loading') return 'Loading'
  if (lists === 'failed') return NOT_RESPONDING
  return `Nothing matches '${typed}'`
}

function Found({ result }: { result: Result }) {
  return (
    <>
      <span className={styles.name}>
        {result.parts.map((part, at) =>
          part.matched ? <b key={at}>{part.text}</b> : <span key={at}>{part.text}</span>,
        )}
      </span>
      <span className={styles.detail}>
        <span className={styles.where} title={result.detail ?? undefined}>
          {result.detail}
        </span>
        {result.stage && <StageLabel stage={result.stage} />}
      </span>
    </>
  )
}

/** Finds an organization, contact or deal by part of its name, from any screen. */
export function SearchBox() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [used, setUsed] = useState(false)
  const [lists, setLists] = useState<Loading>('loading')
  const [expanded, setExpanded] = useState(new Set<string>())
  const [isOpen, setIsOpen] = useState(false)

  const sections = useMemo(
    () =>
      searchRecords(typeof lists === 'string' ? noRecords : lists, text).map((group) =>
        toSection(group, expanded),
      ),
    [lists, text, expanded],
  )
  const typed = text.trim()

  const choose = (key: string) => {
    if (key.startsWith('more/')) {
      setExpanded(new Set(expanded).add(key.slice('more/'.length)))
      return
    }
    void navigate(`/${key}`)
    setText('')
  }

  // Escape closes the results first, and clears the box when there's nothing left to close.
  const clearOnEscape = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape' && !isOpen) setText('')
  }

  return (
    <>
      {used && <LoadRecords onLoaded={setLists} />}
      <ComboBox
        aria-label="Search organizations, contacts and deals"
        className={styles.search!}
        allowsCustomValue
        // Only once something's typed, so an empty box doesn't count as open and hide the page.
        allowsEmptyCollection={Boolean(typed)}
        menuTrigger="focus"
        items={sections}
        inputValue={text}
        onInputChange={(next) => {
          setText(next)
          setExpanded(new Set())
        }}
        selectedKey={null}
        onSelectionChange={(key) => key !== null && choose(String(key))}
        onOpenChange={setIsOpen}
        onFocus={() => setUsed(true)}
      >
        <div className={styles.field}>
          <SearchIcon />
          <Input
            className={styles.input!}
            placeholder="Search"
            autoComplete="off"
            onKeyDown={clearOnEscape}
          />
        </div>
        {typed && (
          <Popover className={styles.popover!}>
            <ListBox<Section>
              className={styles.list!}
              renderEmptyState={() => (
                <p className={styles.nothing}>{emptyMessage(lists, typed)}</p>
              )}
            >
              {(section) => (
                <ListBoxSection
                  id={section.id}
                  aria-label={section.heading}
                  className={styles.section!}
                >
                  <Header className={styles.heading}>{section.heading}</Header>
                  <Collection items={section.rows}>
                    {(row) =>
                      row.result ? (
                        <ListBoxItem
                          id={row.id}
                          textValue={row.result.name}
                          className={styles.option!}
                        >
                          <Found result={row.result} />
                        </ListBoxItem>
                      ) : (
                        <ListBoxItem
                          id={row.id}
                          textValue={`Show all ${row.hiddenCount}`}
                          className={`${styles.option} ${styles.more}`}
                        >
                          Show all {row.hiddenCount}
                        </ListBoxItem>
                      )
                    }
                  </Collection>
                </ListBoxSection>
              )}
            </ListBox>
          </Popover>
        )}
      </ComboBox>
    </>
  )
}
