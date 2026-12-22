import { QueryClientProvider } from '@tanstack/react-query'
import { I18nProvider } from 'react-aria-components'
import {
  Link,
  NavLink,
  Outlet,
  type RouteObject,
  ScrollRestoration,
  createBrowserRouter,
} from 'react-router'
import { RouterProvider } from 'react-router/dom'
import styles from './app.module.css'
import { Button } from './components/button'
import { Notice } from './components/messages'
import { ModeToggle } from './components/mode-toggle'
import { UnsavedGuard } from './components/unsaved'
import { createQueryClient } from './lib/queries'
import { ContactPage } from './pages/contact'
import { ContactsPage } from './pages/contacts'
import { DashboardPage } from './pages/dashboard/dashboard'
import { DealPage } from './pages/deal'
import { DealsPage } from './pages/deals'
import { linkStyles } from './pages/links'
import { OrganizationPage } from './pages/organization'
import { OrganizationsPage } from './pages/organizations'
import { PipelinePage } from './pages/pipeline/pipeline'
import { DealFormsProvider, useDealForms } from './records/deal-forms'

const sections = [
  { name: 'Dashboard', path: '/' },
  { name: 'Organizations', path: '/organizations' },
  { name: 'Contacts', path: '/contacts' },
  { name: 'Deals', path: '/deals' },
  { name: 'Pipeline', path: '/pipeline' },
]

function Header() {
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
      <div className={styles.actions}>
        <ModeToggle />
        <Button kind="main" onClick={() => addDeal()}>
          Add deal
        </Button>
      </div>
    </header>
  )
}

const Layout = () => (
  <UnsavedGuard>
    <DealFormsProvider>
      <Header />
      <main className={styles.main}>
        <Outlet />
      </main>
      <ScrollRestoration />
    </DealFormsProvider>
  </UnsavedGuard>
)

const NoSuchPage = () => (
  <Notice title="There's no page at this address">
    <Link to="/" className={linkStyles.name}>
      Go to the dashboard
    </Link>
  </Notice>
)

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/organizations', element: <OrganizationsPage /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <ContactsPage /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <DealsPage /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <PipelinePage /> },
      { path: '*', element: <NoSuchPage /> },
    ],
  },
]

const router = createBrowserRouter(routes)

const queryClient = createQueryClient()

export const App = () => (
  <I18nProvider locale="en-US">
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </I18nProvider>
)
