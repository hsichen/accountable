import type { Selection } from 'react-aria-components'
import {
  Button,
  Header,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  Tooltip,
  TooltipTrigger,
} from 'react-aria-components'
import { type Theme, useTheme } from '../lib/mode'
import { initials } from '../lib/people'
import { useSession } from '../lib/session'
import { CheckIcon } from './icons'
import styles from './user-menu.module.css'

const themes: { id: Theme; name: string }[] = [
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' },
  { id: 'system', name: 'System' },
]

/**
 * The round button with your initials, and the menu it opens: who you are, the theme, and Sign
 * out. It stays mounted while the menu is closed, so the theme applies from the start.
 */
export function UserMenu() {
  const { view, signOut } = useSession()
  const { theme, choose } = useTheme()
  if (view.status !== 'signed-in') return null
  const { name, email } = view.person

  const pick = (selection: Selection) => {
    const [picked] = selection === 'all' ? [] : selection
    if (picked) choose(picked as Theme)
  }

  return (
    <MenuTrigger>
      <TooltipTrigger delay={600}>
        <Button aria-label="Your menu" className={styles.button!}>
          {initials(name)}
        </Button>
        <Tooltip placement="bottom" offset={8} className={styles.tip!}>
          Your menu
        </Tooltip>
      </TooltipTrigger>
      <Popover placement="bottom end" offset={8} className={styles.popover!}>
        <div className={styles.who}>
          <strong>{name}</strong>
          <span>{email}</span>
        </div>
        <Menu className={styles.menu!}>
          <MenuSection selectionMode="single" selectedKeys={[theme]} onSelectionChange={pick}>
            <Header className={styles.heading!}>Theme</Header>
            {themes.map(({ id, name }) => (
              <MenuItem
                key={id}
                id={id}
                textValue={name}
                shouldCloseOnSelect={false}
                className={styles.item!}
              >
                {name}
                {theme === id && <CheckIcon />}
              </MenuItem>
            ))}
          </MenuSection>
          <MenuSection>
            <MenuItem textValue="Sign out" onAction={() => void signOut()} className={styles.item!}>
              Sign out
            </MenuItem>
          </MenuSection>
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}
