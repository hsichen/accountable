import { type ReactNode, useState } from 'react'
import { Button } from './button'
import { Dialog, DialogButtons } from './dialog'
import styles from './form-dialog.module.css'
import { Problem } from './messages'
import { AskBeforeLosing } from './unsaved'
import { type Form, type FormOptions, useForm } from './use-form'

type FormDialogProps<Values extends object> = Omit<FormOptions<Values>, 'onSaved'> & {
  title: string
  saveLabel?: string
  onClose: () => void
  children: (form: Form<Values>) => ReactNode
}

/** A form over the current screen. Enter saves, and Escape closes. */
export function FormDialog<Values extends object>({
  title,
  saveLabel = 'Save',
  onClose,
  children,
  ...options
}: FormDialogProps<Values>) {
  const form = useForm<Values>({ ...options, onSaved: onClose })
  const [asking, setAsking] = useState(false)
  const close = () => (form.changed ? setAsking(true) : onClose())

  return (
    <Dialog title={title} onClose={close}>
      <form {...form.formProps} className={styles.form}>
        {children(form)}
        {form.problem && <Problem>{form.problem}</Problem>}
        <DialogButtons>
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" kind="main" aria-disabled={form.saving}>
            {saveLabel}
          </Button>
        </DialogButtons>
      </form>
      {asking && (
        <AskBeforeLosing
          leave="Close without saving"
          onLeave={onClose}
          onStay={() => setAsking(false)}
        />
      )}
    </Dialog>
  )
}

/** Puts two fields side by side. */
export const Pair = ({ children }: { children: ReactNode }) => (
  <div className={styles.pair}>{children}</div>
)
