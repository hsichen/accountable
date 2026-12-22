import { Radio, RadioGroup } from 'react-aria-components'
import { Button } from '../components/button'
import { DayInput, LongTextInput, MomentInput, TextInput } from '../components/fields'
import { FormDialog, Pair } from '../components/form-dialog'
import { CallIcon, EmailIcon, NoteIcon } from '../components/icons'
import { Problem } from '../components/messages'
import { type Form, useForm } from '../components/use-form'
import { api } from '../lib/api'
import { currentMinute } from '../lib/dates'
import { useRefresh } from '../lib/queries'
import type { Activity, ActivityType } from '../lib/types'
import { type ActivityValues, blankActivity, checkActivity } from '../lib/validate'
import styles from './activity-form.module.css'

export const ACTIVITY_ICONS = { Note: NoteIcon, Call: CallIcon, Email: EmailIcon }

const TYPES: ActivityType[] = ['Call', 'Email', 'Note']

const toSend = (values: ActivityValues) => ({
  ...values,
  follow_up_date: values.follow_up_date || null,
  next_step: values.follow_up_date ? values.next_step : null,
  done: Boolean(values.follow_up_date) && values.done,
})

const TypeInput = ({
  value,
  onChange,
}: {
  value: ActivityType
  onChange: (type: ActivityType) => void
}) => (
  <RadioGroup
    aria-label="Type"
    orientation="horizontal"
    value={value}
    onChange={(type) => onChange(type as ActivityType)}
    className={styles.types!}
  >
    {TYPES.map((type) => {
      const Icon = ACTIVITY_ICONS[type]
      return (
        <Radio key={type} value={type} className={styles.type!}>
          <Icon /> {type}
        </Radio>
      )
    })}
  </RadioGroup>
)

const FollowUp = ({ form }: { form: Form<ActivityValues> }) => (
  <>
    <DayInput label="Follow-up date" {...form.field('follow_up_date')} canClear />
    {form.values.follow_up_date && <TextInput label="Next step" {...form.field('next_step')} />}
  </>
)

/** The form that's always open above a timeline. Logging a call takes a description and Save. */
export function LogActivity({ about }: { about: { contact_id: number } | { deal_id: number } }) {
  const refresh = useRefresh()
  const form: Form<ActivityValues> = useForm<ActivityValues>({
    initial: blankActivity(),
    check: checkActivity,
    save: async (values) => {
      await api.post('activities', { ...toSend(values), ...about })
      await refresh()
    },
    onSaved: () => form.reset(blankActivity()),
  })
  // The page may have been open for a while. Until something is typed, "now" moves along.
  const bringUpToDate = () => {
    if (!form.changed && form.values.happened_at !== currentMinute()) form.reset(blankActivity())
  }

  return (
    <form
      {...form.formProps}
      className={styles.log}
      aria-label="Log an activity"
      onFocus={bringUpToDate}
    >
      <TypeInput {...form.field('type')} />
      <LongTextInput label="Description" {...form.field('description')} rows={2} />
      <div className={styles.row}>
        <MomentInput label="When" {...form.field('happened_at')} />
        <FollowUp form={form} />
      </div>
      {form.problem && <Problem>{form.problem}</Problem>}
      <Button type="submit" kind="main" className={styles.save} aria-disabled={form.saving}>
        Log {form.values.type.toLowerCase()}
      </Button>
    </form>
  )
}

export function EditActivity({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const refresh = useRefresh()
  return (
    <FormDialog<ActivityValues>
      title={`Edit ${activity.type.toLowerCase()}`}
      saveLabel="Save changes"
      initial={{
        type: activity.type,
        description: activity.description,
        happened_at: activity.at,
        follow_up_date: activity.follow_up_date ?? '',
        next_step: activity.next_step ?? '',
        done: activity.done,
      }}
      check={checkActivity}
      save={async (values) => {
        await api.patch(`activities/${activity.id}`, toSend(values))
        await refresh()
      }}
      onClose={onClose}
    >
      {(form) => (
        <>
          <TypeInput {...form.field('type')} />
          {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a dialog moves focus into itself when it opens */}
          <LongTextInput label="Description" {...form.field('description')} autoFocus />
          <Pair>
            <MomentInput label="When" {...form.field('happened_at')} />
          </Pair>
          <Pair>
            <FollowUp form={form} />
          </Pair>
          {form.values.follow_up_date && (
            <label className={styles.done}>
              <input
                type="checkbox"
                checked={form.values.done}
                onChange={(event) => form.change({ done: event.target.checked })}
              />
              Follow-up is done
            </label>
          )}
        </>
      )}
    </FormDialog>
  )
}
