import type { ComponentProps, ReactNode } from 'react'
import styles from './button.module.css'

type ButtonProps = ComponentProps<'button'> & { kind?: 'main' | 'dark' | 'plain' }

export const Button = ({ kind = 'plain', className = '', ...props }: ButtonProps) => (
  <button type="button" {...props} className={`${styles.button} ${styles[kind]} ${className}`} />
)

type IconButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
  label: string
  icon: ReactNode
}

export const IconButton = ({ label, icon, className = '', ...props }: IconButtonProps) => (
  <button
    type="button"
    {...props}
    aria-label={label}
    title={label}
    className={`${styles.icon} ${className}`}
  >
    {icon}
  </button>
)
