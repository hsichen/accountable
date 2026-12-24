import { QueryClientProvider } from '@tanstack/react-query'
import { I18nProvider } from 'react-aria-components'
import { useEffect } from 'react'
import {
  Link,
  Outlet,
  type RouteObject,
  ScrollRestoration,
  createBrowserRouter,
} from 'react-router'
import { RouterProvider } from 'react-router/dom'
import styles from './app.module.css'
import { Notice } from './components/messages'
import { SignedIn } from './components/signed-in'
import { TopBar } from './components/top-bar'
import { UnsavedGuard } from './components/unsaved'
import { createQueryClient } from './lib/queries'
import { Session, SessionProvider } from './lib/session'
import { ContactPage } from './pages/contact'
import { ContactsPage } from './pages/contacts'
import { DashboardPage } from './pages/dashboard/dashboard'
import { DealPage } from './pages/deal'
import { DealsPage } from './pages/deals'
import { linkStyles } from './pages/links'
import { OrganizationPage } from './pages/organization'
import { OrganizationsPage } from './pages/organizations'
import { PipelinePage } from './pages/pipeline/pipeline'
import { DealFormsProvider } from './records/deal-forms'
import { UndoMoveProvider } from './records/undo-move'

const Layout = () => (
  <>
    <SignedIn>
      <UnsavedGuard>
        <UndoMoveProvider>
          <DealFormsProvider>
            <TopBar />
            <main className={styles.main}>
              <Outlet />
            </main>
          </DealFormsProvider>
        </UndoMoveProvider>
      </UnsavedGuard>
    </SignedIn>
    <ScrollRestoration />
  </>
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

const session = new Session()

export function App() {
  useEffect(() => void session.start(), [])
  return (
    <I18nProvider locale="en-US">
      <SessionProvider session={session}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </SessionProvider>
    </I18nProvider>
  )
}
