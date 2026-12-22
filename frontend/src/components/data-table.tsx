import {
  type SortingState,
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import { useSessionState } from '../lib/use-session-state'
import { Button, IconButton } from './button'
import styles from './data-table.module.css'
import { DeleteIcon, DownIcon, EditIcon, SearchIcon, UpIcon } from './icons'
import { Notice } from './messages'

export type Column<Row> = {
  id: string
  header: string
  /** What the column sorts by. Empty values come last either way. */
  value: (row: Row) => string | number | null
  /** What's on screen as text, which is also what search looks through. */
  text?: (row: Row) => string
  show?: (row: Row) => ReactNode
  number?: boolean
  width?: string
  /** Sorts rows that are equal in this column. */
  thenBy?: string
}

type Filter<Row> = {
  label: string
  value: (row: Row) => string
  options: { label: string; value: string | null }[]
}

type DataTableProps<Row> = {
  /** Its search, sort and filter are remembered under this name. */
  name: string
  title: string
  nouns: [one: string, many: string]
  /** What goes here, for when there's nothing yet. */
  empty: string
  rows: Row[]
  columns: Column<Row>[]
  initialSort: string[]
  filter?: Filter<Row>
  onAdd: () => void
  onEdit: (row: Row) => void
  onDelete: (row: Row) => void
  /** A record that was just saved, to bring into view. */
  saved?: { id: number } | null
}

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
})

const words = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

const compare = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number' ? a - b : words.compare(String(a), String(b))

export function DataTable<Row extends { id: number; name: string }>({
  name,
  title,
  nouns: [one, many],
  empty,
  rows,
  columns,
  initialSort,
  filter,
  onAdd,
  onEdit,
  onDelete,
  saved,
}: DataTableProps<Row>) {
  const [search, setSearch] = useSessionState(`${name}.search`, '')
  const [choice, setChoice] = useSessionState<string | null>(`${name}.filter`, null)
  const [sorting, setSorting] = useSessionState<SortingState>(
    `${name}.sort`,
    initialSort.flatMap((id) => withTies(columns, id, false)),
  )

  const byId = useMemo(() => new Map(columns.map((column) => [column.id, column])), [columns])
  const definitions = useMemo(() => {
    const helper = createColumnHelper<typeof features, Row>()
    return helper.columns(
      columns.map((column) =>
        // An empty value has to be undefined for the table to put it last.
        helper.accessor(
          (row) => (column.value(row) === '' ? undefined : (column.value(row) ?? undefined)),
          {
            id: column.id,
            sortUndefined: 'last',
            sortFn: (a, b, id) => compare(a.getValue(id), b.getValue(id)),
          },
        ),
      ),
    )
  }, [columns])
  const chosen = useMemo(
    () => (filter && choice !== null ? rows.filter((row) => filter.value(row) === choice) : rows),
    [rows, filter, choice],
  )

  const table = useTable({
    features,
    columns: definitions,
    data: chosen,
    getRowId: (row) => String(row.id),
    state: { sorting, globalFilter: search.trim() },
    onSortingChange: setSorting,
    getColumnCanGlobalFilter: () => true,
    globalFilterFn: (row, id, typed: string) => {
      const column = byId.get(id)!
      const value = column.value(row.original)
      const shown = column.text?.(row.original) ?? ''
      // A number can be found as it's shown, $64,000, or as it's typed, 64000.
      const found =
        typeof value === 'string' || (typeof value === 'number' && column.number)
          ? String(value)
          : ''
      return `${shown}\n${found}`.toLowerCase().includes(typed.toLowerCase())
    },
  })
  const visible = table.getRowModel().rows

  function sortBy(id: string) {
    const [first] = sorting
    setSorting(withTies(columns, id, first?.id === id && !first.desc))
  }

  function clear() {
    setSearch('')
    setChoice(null)
  }

  // Brings a record that was just saved into view, once, even if the search or filter hides it.
  const shown = useRef<unknown>(null)
  const savedRow = useRef<HTMLTableRowElement>(null)
  useEffect(() => {
    if (!saved || shown.current === saved || !rows.some((row) => row.id === saved.id)) return
    if (savedRow.current) {
      savedRow.current.scrollIntoView({ block: 'nearest' })
      shown.current = saved
    } else {
      setSearch('')
      setChoice(null)
    }
  })

  const add = (
    <Button kind="main" onClick={onAdd}>
      Add {one}
    </Button>
  )

  if (!rows.length) {
    return (
      <>
        <div className={styles.head}>
          <h1>{title}</h1>
        </div>
        <section className={styles.panel}>
          <Notice title={empty}>{add}</Notice>
        </section>
      </>
    )
  }

  return (
    <>
      <div className={styles.head}>
        <h1>{title}</h1>
        {filter && (
          <div role="group" aria-label={filter.label} className={styles.filter}>
            {filter.options.map(({ label, value }) => (
              <button
                key={label}
                type="button"
                aria-pressed={choice === value}
                onClick={() => setChoice(value)}
              >
                {label}{' '}
                <span className="num">
                  {value === null
                    ? rows.length
                    : rows.filter((row) => filter.value(row) === value).length}
                </span>
              </button>
            ))}
          </div>
        )}
        <label className={styles.search}>
          <SearchIcon />
          <input
            type="search"
            aria-label={`Search ${many}`}
            placeholder={`Search ${many}`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {add}
      </div>
      <section className={styles.panel}>
        {visible.length ? (
          <table className={styles.table}>
            <colgroup>
              {columns.map((column) => (
                <col key={column.id} style={{ width: column.width }} />
              ))}
              <col className={styles.actionsWidth} />
            </colgroup>
            <thead>
              <tr>
                {columns.map((column) => {
                  const [first] = sorting
                  const direction =
                    first?.id !== column.id ? 'none' : first.desc ? 'descending' : 'ascending'
                  return (
                    <th
                      key={column.id}
                      aria-sort={direction}
                      className={column.number ? styles.number : ''}
                    >
                      <button type="button" onClick={() => sortBy(column.id)}>
                        {column.header}
                        {direction === 'ascending' && <UpIcon size={13} />}
                        {direction === 'descending' && <DownIcon size={13} />}
                      </button>
                    </th>
                  )
                })}
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {visible.map(({ id, original: row }) => {
                const isSaved = saved?.id === row.id
                return (
                  <tr
                    key={id}
                    ref={isSaved ? savedRow : null}
                    className={isSaved ? styles.saved : ''}
                  >
                    {columns.map((column) => (
                      <td key={column.id} className={column.number ? `num ${styles.number}` : ''}>
                        {cell(column, row)}
                      </td>
                    ))}
                    <td className={styles.actions}>
                      <IconButton
                        label={`Edit ${row.name}`}
                        icon={<EditIcon />}
                        onClick={() => onEdit(row)}
                      />
                      <IconButton
                        label={`Delete ${row.name}`}
                        icon={<DeleteIcon />}
                        onClick={() => onDelete(row)}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <Notice
            title={
              search.trim() ? `No ${many} match '${search.trim()}'` : `No ${many} match this filter`
            }
          >
            <Button onClick={clear}>{filter ? 'Clear search and filter' : 'Clear search'}</Button>
          </Notice>
        )}
      </section>
    </>
  )
}

function cell<Row>(column: Column<Row>, row: Row): ReactNode {
  const value = column.value(row)
  if (value === null || value === '') return null
  return column.show?.(row) ?? column.text?.(row) ?? value
}

function withTies<Row>(columns: Column<Row>[], id: string, desc: boolean): SortingState {
  const thenBy = columns.find((column) => column.id === id)?.thenBy
  return [{ id, desc }, ...(thenBy ? [{ id: thenBy, desc: false }] : [])]
}
