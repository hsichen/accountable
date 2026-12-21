import type { ReactNode } from 'react'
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
