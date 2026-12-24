import type { ComponentProps, ReactNode } from 'react'
import { IconButton } from './button'
import { CloseIcon } from './icons'
import styles from './toast.module.css'

/** A short message at the bottom of the screen, in view however far down the page is. */
export const Toast = ({ children, onDismiss }: { children: ReactNode; onDismiss: () => void }) => (
  <div className={styles.toast}>
    {children}
    <IconButton label="Dismiss" icon={<CloseIcon size={14} />} onClick={onDismiss} />
  </div>
)

/** A button in a toast, such as Undo, that reads as the toast's one action. */
export const ToastAction = (props: Omit<ComponentProps<'button'>, 'className'>) => (
  <button type="button" {...props} className={styles.action} />
)
