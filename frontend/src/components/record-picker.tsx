import { useLayoutEffect, useRef } from 'react'
import { Button, ComboBox, Input, ListBox, ListBoxItem, Popover } from 'react-aria-components'
import type { Picked } from '../lib/validate'
import { type FieldProps, FieldLabel, FieldProblem, saveOnEnter } from './fields'
import styles from './fields.module.css'
import { ChevronIcon } from './icons'

export type Choice = { id: number; name: string; detail?: string | null }

type Option = { id: number | 'add'; name: string; detail?: string | null }

/** Finds a record by typing part of its name, or adds one by name. */
export function RecordPicker({
  label,
  value,
  onChange,
  error,
  choices,
}: FieldProps<Picked> & { choices: Choice[] }) {
  // Picking something reports the choice and then the text, in the same moment.
  const latest = useRef(value)
  useLayoutEffect(() => {
    latest.current = value
  })
  const report = (picked: Picked) => {
    latest.current = picked
    onChange(picked)
  }

  const typed = value.text.trim()
  const settled = value.id !== null || value.isNew
  const lower = typed.toLowerCase()
  // Opening the list with something already picked shows everything, not just that one.
  const matches = settled
    ? choices
    : choices.filter((choice) => choice.name.toLowerCase().includes(lower))
  const exact = choices.some((choice) => choice.name.toLowerCase() === lower)
  const options: Option[] = [...matches]
  if (typed && !exact) options.push({ id: 'add', name: typed })

  return (
    <ComboBox
      allowsCustomValue
      // Without this, a name pasted in while there are no records to list never offers to add it.
      allowsEmptyCollection
      value={value.isNew ? 'add' : value.id}
      onChange={(key) => {
        if (key === 'add') report({ id: null, text: latest.current.text.trim(), isNew: true })
        else if (key !== null) {
          const chosen = choices.find((choice) => choice.id === key)
          if (chosen) report({ id: chosen.id, text: chosen.name, isNew: false })
        }
      }}
      inputValue={value.text}
      onInputChange={(text) => {
        if (text !== latest.current.text) report({ id: null, text, isNew: false })
      }}
      items={options}
      isInvalid={Boolean(error)}
      className={styles.field!}
    >
      <FieldLabel>{label}</FieldLabel>
      <div className={styles.box} onKeyDownCapture={saveOnEnter}>
        <Input className={styles.input!} autoComplete="off" placeholder="Type to search" />
        {value.isNew && <span className={styles.isNew}>New</span>}
        <Button className={styles.small!}>
          <ChevronIcon />
        </Button>
      </div>
      <FieldProblem>{error}</FieldProblem>
      <Popover className={styles.popover!}>
        <ListBox<Option>
          className={styles.list!}
          renderEmptyState={() => <p className={styles.nothing}>Type a name to add it</p>}
        >
          {(option) => (
            <ListBoxItem id={option.id} textValue={option.name} className={styles.option!}>
              {option.id === 'add' ? (
                <strong>Add '{option.name}'</strong>
              ) : (
                <>
                  <span>{option.name}</span>
                  {option.detail && <span className="soft">{option.detail}</span>}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  )
}
