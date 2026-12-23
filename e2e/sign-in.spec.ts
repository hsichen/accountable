import type { Page } from '@playwright/test'
import { apiPort } from './environment'
import { expect, test } from './fixtures'
import { menu, openUserMenu } from './helpers'

test.use({ signedIn: false })

const signInScreen = (page: Page) => page.getByRole('heading', { name: 'Sign in', level: 1 })
const signInAsLocalUser = (page: Page) =>
  page.getByRole('button', { name: 'Sign in as Local user' }).click()

test('signed out, every address shows the sign-in screen, with no menu bar', async ({
  page,
  api,
}) => {
  const [deal] = (await (await api.get('/api/deals')).json()) as { id: number }[]
  for (const address of ['/', `/deals/${deal!.id}`, '/no-such-page']) {
    await page.goto(address)
    await expect(signInScreen(page)).toBeVisible()
    await expect(
      page.getByText('Running on this computer, with no Supabase settings.'),
    ).toBeVisible()
    await expect(page.getByRole('banner')).toHaveCount(0)
  }
})

test('the API refuses every request without a sign-in, and reads nothing', async ({ request }) => {
  const answer = await request.get(`http://127.0.0.1:${apiPort}/api/deals`)
  expect(answer.status()).toBe(401)
  expect(await answer.json()).toEqual({ detail: 'Sign in to carry on' })
})

test('signing in lands on the page that was asked for, and a reload stays signed in', async ({
  page,
  api,
}) => {
  const deals = (await (await api.get('/api/deals')).json()) as { id: number; name: string }[]
  const deal = deals.at(-1)!
  await page.goto(`/deals/${deal.id}`)
  await signInAsLocalUser(page)
  await expect(page.getByRole('heading', { name: deal.name, level: 1 })).toBeVisible()
  await expect(page).toHaveURL(`/deals/${deal.id}`)

  await page.reload()
  await expect(page.getByRole('heading', { name: deal.name, level: 1 })).toBeVisible()
  await expect(signInScreen(page)).toHaveCount(0)
  await expect(menu(page, 'Deals')).toBeVisible()
})

test('signing out from the user menu shows the sign-in screen, and Back shows no record', async ({
  page,
  api,
}) => {
  const [deal] = (await (await api.get('/api/deals')).json()) as { id: number; name: string }[]
  await page.goto('/')
  await signInAsLocalUser(page)
  await menu(page, 'Deals').click()
  await page.getByRole('link', { name: deal!.name, exact: true }).click()
  await expect(page.getByRole('heading', { name: deal!.name, level: 1 })).toBeVisible()

  const userMenu = await openUserMenu(page)
  await userMenu.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(signInScreen(page)).toBeVisible()
  await expect(page.getByRole('banner')).toHaveCount(0)

  await page.goBack()
  await expect(signInScreen(page)).toBeVisible()
  await expect(page.getByText(deal!.name)).toHaveCount(0)
})
