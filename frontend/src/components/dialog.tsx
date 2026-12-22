import type { ReactNode } from 'react'
import { Dialog as AriaDialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import styles from './dialog.module.css'

type DialogProps = {
  title: string
  /** Called for Escape and for a click outside, too. */
  onClose: () => void
  children: ReactNode
  /** A dialog that asks a question, such as before deleting. */
  asks?: boolean
}

export const Dialog = ({ title, onClose, children, asks = false }: DialogProps) => (
  <ModalOverlay
    isOpen
    isDismissable
    onOpenChange={(open) => open || onClose()}
    className={styles.overlay!}
  >
    <Modal className={`${styles.modal} ${asks ? styles.small : ''}`}>
      <AriaDialog role={asks ? 'alertdialog' : 'dialog'} className={styles.dialog!}>
        <Heading slot="title" className={styles.title!}>
          {title}
        </Heading>
        {children}
      </AriaDialog>
    </Modal>
  </ModalOverlay>
)

/** The row of buttons at the bottom of a dialog. */
export const DialogButtons = ({ children }: { children: ReactNode }) => (
  <div className={styles.buttons}>{children}</div>
)
