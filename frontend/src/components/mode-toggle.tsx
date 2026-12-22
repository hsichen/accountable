import { ToggleButton, Tooltip, TooltipTrigger } from 'react-aria-components'
import { useMode } from '../lib/mode'
import { MoonIcon, SunIcon } from './icons'
import styles from './mode-toggle.module.css'

/** The round button in the menu. Its name stays "Dark mode", and it's pressed while dark is on. */
export function ModeToggle() {
  const { mode, toggle } = useMode()
  return (
    <TooltipTrigger delay={600}>
      <ToggleButton
        aria-label="Dark mode"
        isSelected={mode === 'dark'}
        onChange={() => toggle()}
        className={styles.toggle!}
      >
        {mode === 'dark' ? <MoonIcon size={18} /> : <SunIcon size={18} />}
      </ToggleButton>
      <Tooltip placement="bottom" offset={8} className={styles.tip!}>
        Dark mode
      </Tooltip>
    </TooltipTrigger>
  )
}
