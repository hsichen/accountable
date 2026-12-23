import { Link, NavLink } from 'react-router'
import { useDealForms } from '../records/deal-forms'
import { Button } from './button'
import { SearchBox } from './search-box'
import styles from './top-bar.module.css'
import { UserMenu } from './user-menu'

const sections = [
  { name: 'Dashboard', path: '/' },
  { name: 'Organizations', path: '/organizations' },
  { name: 'Contacts', path: '/contacts' },
  { name: 'Deals', path: '/deals' },
  { name: 'Pipeline', path: '/pipeline' },
]

/** The menu bar across the top of every screen once someone has signed in. */
export function TopBar() {
  const { addDeal } = useDealForms()
  return (
    <header className={styles.header}>
      <Link to="/" className={styles.brand}>
        Accountable
      </Link>
      <nav aria-label="Sections" className={styles.menu}>
        {sections.map(({ name, path }) => (
          <NavLink key={path} to={path} end={path === '/'} className={styles.section}>
            {name}
          </NavLink>
        ))}
      </nav>
      <SearchBox />
      <div className={styles.actions}>
        <Button kind="main" onClick={() => addDeal()}>
          Add deal
        </Button>
        <UserMenu />
      </div>
    </header>
  )
}
