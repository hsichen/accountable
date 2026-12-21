import { type CalendarDate, type CalendarDateTime, parseDate, parseDateTime } from '@internationalized/date'
import type { KeyboardEvent, ReactNode } from 'react'
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  ComboBox,
  DateInput,
  DatePicker,
  DateSegment,
  Dialog,
  FieldError,
  Group,
  Heading,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select,
  SelectValue,
  TextArea,
  TextField,
} from 'react-aria-components'
import { currentDay } from '../lib/dates'
import styles from './fields.module.css'
import { AlertIcon, CalendarIcon, CheckIcon, ChevronIcon, CloseIcon } from './icons'

export type FieldProps<Value> = {
  label: string
  value: Value
  onChange: (value: Value) => void
  error?: string | undefined
  hint?: string
  autoFocus?: boolean
}

export const FieldLabel = ({ children, hint }: { children: ReactNode; hint?: string | undefined }) => (
  <Label className={styles.label!}>
    {children}
    {hint && <span className={styles.hint}> {hint}</span>}
  </Label>
)

export const FieldProblem = ({ children }: { children?: string | undefined }) => (
  <FieldError className={styles.problem!}>
    {children && (
      <>
        <AlertIcon size={14} />
        {children}
      </>
    )}
  </FieldError>
)

const shared = ({ value, onChange, error, autoFocus }: FieldProps<string>) => ({
  value,
  onChange,
  isInvalid: Boolean(error),
  autoFocus: autoFocus ?? false,
  className: styles.field!,
})

export const TextInput = ({
  prefix,
  disabled,
  number,
  ...props
}: FieldProps<string> & { prefix?: string; disabled?: boolean; number?: boolean }) => (
  <TextField {...shared(props)} isDisabled={disabled ?? false}>
    <FieldLabel hint={props.hint}>{props.label}</FieldLabel>
    <div className={`${styles.box} ${number ? 'num' : ''}`}>
      {prefix && <span className={styles.prefix}>{prefix}</span>}
      <Input className={styles.input!} inputMode={number ? 'numeric' : undefined} autoComplete="off" />
    </div>
    <FieldProblem>{props.error}</FieldProblem>
  </TextField>
)

export const LongTextInput = ({ rows = 3, ...props }: FieldProps<string> & { rows?: number }) => (
  <TextField {...shared(props)}>
    <FieldLabel hint={props.hint}>{props.label}</FieldLabel>
    <TextArea className={`${styles.box} ${styles.long}`} rows={rows} />
    <FieldProblem>{props.error}</FieldProblem>
  </TextField>
)

export function ChoiceInput<Choice extends string>({
  label,
  value,
  onChange,
  error,
  choices,
  show = (choice) => choice,
}: FieldProps<Choice> & { choices: readonly Choice[]; show?: (choice: Choice) => ReactNode }) {
  return (
    <Select
      value={value}
      onChange={(key) => key !== null && onChange(key as Choice)}
      isInvalid={Boolean(error)}
      className={styles.field!}
    >
      <FieldLabel>{label}</FieldLabel>
      <Button className={`${styles.box} ${styles.select}`}>
        <SelectValue>{() => show(value)}</SelectValue>
        <ChevronIcon />
      </Button>
      <FieldProblem>{error}</FieldProblem>
      <Popover className={styles.popover!}>
        <ListBox className={styles.list!}>
          {choices.map((choice) => (
            <ListBoxItem key={choice} id={choice} textValue={choice} className={styles.option!}>
              {show(choice)}
              {choice === value && <CheckIcon />}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  )
}

/**
 * Enter saves the form, but a box with its list open takes the key just to close the list.
 * When something in the list is highlighted, Enter still picks it.
 */
export function saveOnEnter(event: KeyboardEvent<HTMLElement>) {
  const box = event.target as HTMLElement
  const listIsOpen = box.getAttribute('aria-expanded') === 'true' && box.role === 'combobox'
  if (event.key !== 'Enter' || !listIsOpen || box.hasAttribute('aria-activedescendant')) return
  box.closest('form')?.requestSubmit()
}

/** Free text that suggests what's been used before. */
export function SuggestInput({ label, value, onChange, error, suggestions }: FieldProps<string> & { suggestions: string[] }) {
  const typed = value.trim().toLowerCase()
  // What's already there in full isn't worth suggesting. It would be highlighted, and so take Enter.
  const matches = suggestions.filter((text) => text !== value && text.toLowerCase().includes(typed))
  return (
    <ComboBox
      allowsCustomValue
      value={suggestions.includes(value) ? value : null}
      onChange={(key) => key !== null && onChange(String(key))}
      inputValue={value}
      onInputChange={onChange}
      items={matches.map((text) => ({ id: text }))}
      isInvalid={Boolean(error)}
      className={styles.field!}
    >
      <FieldLabel>{label}</FieldLabel>
      <div className={styles.box} onKeyDownCapture={saveOnEnter}>
        <Input className={styles.input!} autoComplete="off" />
      </div>
      <FieldProblem>{error}</FieldProblem>
      <Popover className={styles.popover!}>
        <ListBox<{ id: string }> className={styles.list!}>
          {({ id }) => (
            <ListBoxItem textValue={id} className={styles.option!}>
              {id}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  )
}

type DateBoxProps<Value extends CalendarDate | CalendarDateTime> = Omit<FieldProps<string>, 'value' | 'onChange'> & {
  value: Value | null
  onChange: (value: Value | null) => void
  withTime?: boolean
  canClear?: boolean
}

function DateBox<Value extends CalendarDate | CalendarDateTime>({
  label,
  hint,
  value,
  onChange,
  error,
  autoFocus = false,
  withTime = false,
  canClear = false,
}: DateBoxProps<Value>) {
  return (
    <DatePicker<CalendarDate | CalendarDateTime>
      value={value}
      onChange={(date) => onChange(date as Value | null)}
      granularity={withTime ? 'minute' : 'day'}
      placeholderValue={currentDay()}
      autoFocus={autoFocus}
      isInvalid={Boolean(error)}
      className={styles.field!}
    >
      <FieldLabel hint={hint}>{label}</FieldLabel>
      <Group className={`${styles.box} ${styles.date}`}>
        {/* The parts of a date aren't text boxes, so the browser doesn't submit the form from them. */}
        <div
          className={styles.segments}
          onKeyDownCapture={(event) => {
            if (event.key === 'Enter') event.currentTarget.closest('form')?.requestSubmit()
          }}
        >
          <DateInput className={styles.parts!}>
            {(segment) => <DateSegment segment={segment} className={styles.segment!} />}
          </DateInput>
        </div>
        {canClear && value && (
          <button type="button" className={styles.small} aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onChange(null)}>
            <CloseIcon size={14} />
          </button>
        )}
        <Button className={styles.small!}>
          <CalendarIcon />
        </Button>
      </Group>
      <FieldProblem>{error}</FieldProblem>
      <Popover className={styles.popover!}>
        <Dialog className={styles.calendar!}>
          <Calendar>
            <header className={styles.month}>
              <Button slot="previous" className={`${styles.small} ${styles.previous}`}>
                <ChevronIcon />
              </Button>
              <Heading className={styles.monthName!} />
              <Button slot="next" className={`${styles.small} ${styles.next}`}>
                <ChevronIcon />
              </Button>
            </header>
            <CalendarGrid>
              <CalendarGridHeader>
                {(day) => <CalendarHeaderCell className={styles.weekday!}>{day}</CalendarHeaderCell>}
              </CalendarGridHeader>
              <CalendarGridBody>{(date) => <CalendarCell date={date} className={styles.day!} />}</CalendarGridBody>
            </CalendarGrid>
          </Calendar>
        </Dialog>
      </Popover>
    </DatePicker>
  )
}

/** A day, as "2026-12-18", or nothing. */
export const DayInput = ({ value, onChange, ...props }: FieldProps<string> & { canClear?: boolean }) => (
  <DateBox<CalendarDate>
    {...props}
    value={value ? parseDate(value) : null}
    onChange={(date) => onChange(date?.toString() ?? '')}
  />
)

/** A day and time, as "2026-12-18T10:45", or nothing. */
export const MomentInput = ({ value, onChange, ...props }: FieldProps<string>) => (
  <DateBox<CalendarDateTime>
    {...props}
    withTime
    value={value ? parseDateTime(value) : null}
    onChange={(date) => onChange(date?.toString().slice(0, 16) ?? '')}
  />
)
