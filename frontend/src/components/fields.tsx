import {
  type CalendarDate,
  type CalendarDateTime,
  parseDate,
  parseDateTime,
} from '@internationalized/date'
import {
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  ComboBox,
  type DateFieldState,
  DateFieldStateContext,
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
import { UNFINISHED } from '../lib/validate'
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

export const FieldLabel = ({
  children,
  hint,
}: {
  children: ReactNode
  hint?: string | undefined
}) => (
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

/** What browsers and password managers may fill in, for the sign-in screen's two fields. */
const signInFields = {
  email: { type: 'email', autoComplete: 'username' },
  password: { type: 'password', autoComplete: 'current-password' },
} as const

export const TextInput = ({
  prefix,
  disabled,
  number,
  signIn,
  ...props
}: FieldProps<string> & {
  prefix?: string
  disabled?: boolean
  number?: boolean
  signIn?: keyof typeof signInFields
}) => (
  <TextField
    {...shared(props)}
    isDisabled={disabled ?? false}
    type={signIn ? signInFields[signIn].type : 'text'}
  >
    <FieldLabel hint={props.hint}>{props.label}</FieldLabel>
    <div className={`${styles.box} ${number ? 'num' : ''}`}>
      {prefix && <span className={styles.prefix}>{prefix}</span>}
      <Input
        className={styles.input!}
        inputMode={number ? 'numeric' : undefined}
        autoComplete={signIn ? signInFields[signIn].autoComplete : 'off'}
      />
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
export function SuggestInput({
  label,
  value,
  onChange,
  error,
  suggestions,
}: FieldProps<string> & { suggestions: string[] }) {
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

type DateBoxProps = FieldProps<string> & {
  parse: (text: string) => CalendarDate | CalendarDateTime
  withTime?: boolean
  canClear?: boolean
}

function DateBox({
  label,
  hint,
  value,
  onChange,
  error,
  parse,
  autoFocus = false,
  withTime = false,
  canClear = false,
}: DateBoxProps) {
  // The date picker only knows whole dates, so it keeps the last one while a part is missing.
  const [whole, setWhole] = useState(value === UNFINISHED ? '' : value)
  if (value !== UNFINISHED && value !== whole) setWhole(value)
  // It starts its parts again whenever it's given another object, even for the same day.
  const date = useMemo(() => (whole ? parse(whole) : null), [whole, parse])
  const [round, setRound] = useState(0)

  return (
    <DatePicker<CalendarDate | CalendarDateTime>
      key={round}
      value={date}
      onChange={(picked) => onChange(picked?.toString().slice(0, withTime ? 16 : 10) ?? '')}
      granularity={withTime ? 'minute' : 'day'}
      placeholderValue={currentDay()}
      // eslint-disable-next-line jsx-a11y/no-autofocus -- only set by the dialogs that hold these fields
      autoFocus={autoFocus && round === 0}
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
            {(segment) => (
              <DatePart
                segment={segment}
                value={value}
                whole={whole}
                onChange={onChange}
                onReset={() => setRound((before) => before + 1)}
              />
            )}
          </DateInput>
        </div>
        {canClear && value && (
          <button
            type="button"
            className={styles.small}
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => onChange('')}
          >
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
                {(day) => (
                  <CalendarHeaderCell className={styles.weekday!}>{day}</CalendarHeaderCell>
                )}
              </CalendarGridHeader>
              <CalendarGridBody>
                {(date) => <CalendarCell date={date} className={styles.day!} />}
              </CalendarGridBody>
            </CalendarGrid>
          </Calendar>
        </Dialog>
      </Popover>
    </DatePicker>
  )
}

type Segment = DateFieldState['segments'][number]

type DatePartProps = {
  segment: Segment
  value: string
  whole: string
  onChange: (value: string) => void
  onReset: () => void
}

/**
 * One part of a date. The date picker says nothing until every part is there, so the year, which
 * every date has, also reports when the date stops being whole and when it's whole or empty again.
 */
function DatePart({ segment, value, whole, onChange, onReset }: DatePartProps) {
  const state = useContext(DateFieldStateContext)!
  const shown = { empty: '', unfinished: UNFINISHED, whole }[progress(state)]
  const before = useRef<string>(undefined)

  useEffect(() => {
    if (segment.type !== 'year') return
    const typed = before.current !== shown
    before.current = shown
    if (shown === value) return
    if (typed) onChange(shown)
    // The form changed the date, not the person typing, so what they'd started goes.
    else onReset()
  })

  return <DateSegment segment={segment} className={styles.segment!} />
}

function progress({ segments, value }: DateFieldState) {
  const parts = segments.filter(({ isEditable }) => isEditable)
  const missing = parts.filter(({ isPlaceholder }) => isPlaceholder).length
  if (missing === parts.length) return 'empty'
  // February 30 has all its parts, but it stands for no day until the box is left and corrects it.
  const same = (type: 'year' | 'month' | 'day') =>
    parts.find((part) => part.type === type)?.value === value?.[type]
  return !missing && same('year') && same('month') && same('day') ? 'whole' : 'unfinished'
}

/** A day, as "2026-12-18", or nothing, or UNFINISHED. */
export const DayInput = (props: FieldProps<string> & { canClear?: boolean }) => (
  <DateBox {...props} parse={parseDate} />
)

/** A day and time, as "2026-12-18T10:45", or nothing, or UNFINISHED. */
export const MomentInput = (props: FieldProps<string>) => (
  <DateBox {...props} parse={parseDateTime} withTime />
)
