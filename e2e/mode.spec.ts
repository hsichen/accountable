import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { dialog, openUserMenu, pickTheme, userMenuButton } from './helpers'

const colors = {
  darkPage: 'rgb(4, 35, 46)',
  lightPage: 'rgb(240, 244, 245)',
  black: 'rgb(0, 0, 0)',
  darkField: 'rgb(11, 45, 57)',
  seaMist: 'rgb(205, 216, 219)',
}

/** Checks the mode as a person sees it: the page's color. */
const expectMode = (page: Page, mode: 'light' | 'dark') =>
  expect(page.locator('body')).toHaveCSS(
    'background-color',
    mode === 'dark' ? colors.darkPage : colors.lightPage,
  )

/** The color behind something: its own, or the nearest one around it that isn't see-through. */
const backdrop = (locator: Locator) =>
  locator.evaluate((element) => {
    for (let at: Element | null = element; at; at = at.parentElement) {
      const color = getComputedStyle(at).backgroundColor
      if (color !== 'rgba(0, 0, 0, 0)') return color
    }
    return null
  })

const computerIn = (page: Page, mode: 'light' | 'dark') => page.emulateMedia({ colorScheme: mode })

async function openDashboard(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Where our deals go' })).toBeVisible()
}

test.beforeEach(({ page }) => computerIn(page, 'light'))

test('the theme starts at System, with it ticked', async ({ page }) => {
  await openDashboard(page)
  const menu = await openUserMenu(page)
  await expect(menu.getByRole('menuitemradio', { name: 'System' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(menu.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute(
    'aria-checked',
    'false',
  )
})

test('picking Dark switches at once and leaves the menu open, and Dark is still on after a reload', async ({
  page,
}) => {
  await openDashboard(page)
  await expectMode(page, 'light')
  const menu = await openUserMenu(page)
  await menu.getByRole('menuitemradio', { name: 'Dark' }).click()
  await expectMode(page, 'dark')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.reload()
  await expectMode(page, 'dark')
})

test('Dark is remembered whatever the computer is set to', async ({ page }) => {
  await openDashboard(page)
  await pickTheme(page, 'Dark')
  await computerIn(page, 'dark')
  await page.reload()
  await expectMode(page, 'dark')
  await pickTheme(page, 'Light')
  await page.reload()
  await expectMode(page, 'light')
})

test('the theme works by keyboard', async ({ page }) => {
  await openDashboard(page)
  await userMenuButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expectMode(page, 'dark')
  await page.keyboard.press('Escape')
  await expect(userMenuButton(page)).toBeFocused()
})

test('in dark mode, every section, dialog, picker and tooltip follows', async ({ page }) => {
  await openDashboard(page)
  await pickTheme(page, 'Dark')
  const panels = {
    Dashboard: page.getByRole('heading', { name: 'Where our deals go' }),
    Organizations: page.locator('tbody td').first(),
    Contacts: page.locator('tbody td').first(),
    Deals: page.locator('tbody td').first(),
    Pipeline: page.locator('[data-deal]').first(),
  }
  for (const [name, panel] of Object.entries(panels)) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name }).click()
    await expectMode(page, 'dark')
    if (name !== 'Dashboard')
      await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(panel).toBeVisible()
    expect(await backdrop(panel), name).toBe(colors.black)
  }

  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Dashboard' })
    .click()
  const chart = page.getByRole('region', { name: 'Revenue won each month' })
  const plot = chart.locator('.recharts-surface').first()
  // The chart may still be laying out, so point again until the tooltip shows.
  await expect(async () => {
    await plot.scrollIntoViewIfNeeded()
    const box = (await plot.boundingBox())!
    await page.mouse.move(box.x + box.width - 28, box.y + box.height / 2)
    await expect(chart.getByText(/Dec 2026:/)).toBeVisible({ timeout: 500 })
  }).toPass()
  expect(await backdrop(chart.getByText(/Dec 2026:/))).toBe(colors.seaMist)

  await page.getByRole('banner').getByRole('button', { name: 'Add deal' }).click()
  expect(await backdrop(dialog(page).getByRole('heading', { name: 'Add deal' }))).toBe(colors.black)
  await dialog(page)
    .getByRole('group', { name: /^Close date/ })
    .getByRole('button')
    .click()
  // A popover is a little lighter than the dialog it opens over, so its edge shows.
  expect(await backdrop(page.getByRole('grid'))).toBe(colors.darkField)
})

test('with nothing saved, it opens in the computer’s dark mode', async ({ page }) => {
  await computerIn(page, 'dark')
  await openDashboard(page)
  await expectMode(page, 'dark')
})

test('with nothing saved, it follows the computer as it changes', async ({ page }) => {
  await openDashboard(page)
  await computerIn(page, 'dark')
  await expectMode(page, 'dark')
  await computerIn(page, 'light')
  await expectMode(page, 'light')
})

test('picking System forgets a choice, and the page follows the computer again', async ({
  page,
}) => {
  await openDashboard(page)
  await pickTheme(page, 'Dark')
  await pickTheme(page, 'System')
  await expectMode(page, 'light')
  await computerIn(page, 'dark')
  await expectMode(page, 'dark')
  await page.reload()
  await expectMode(page, 'dark')
})

test('a saved choice stays when the computer changes', async ({ page }) => {
  await openDashboard(page)
  await pickTheme(page, 'Dark')
  await computerIn(page, 'dark')
  await computerIn(page, 'light')
  await expectMode(page, 'dark')
})

test.describe('the sign-in screen follows the theme', () => {
  test('Dark stays on after signing out', async ({ page }) => {
    await openDashboard(page)
    await pickTheme(page, 'Dark')
    const menu = await openUserMenu(page)
    await menu.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible()
    await expectMode(page, 'dark')
  })

  test('with System, it follows the computer', async ({ page }) => {
    await computerIn(page, 'dark')
    await openDashboard(page)
    const menu = await openUserMenu(page)
    await menu.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible()
    await expectMode(page, 'dark')
    await computerIn(page, 'light')
    await expectMode(page, 'light')
  })
})

test.describe('no flash on opening: the page is right before the app’s script runs', () => {
  /** Reloads with main.tsx refused, so only index.html and its linked CSS can set the mode. */
  async function reloadWithoutTheApp(page: Page) {
    await page.route('**/src/main.tsx', (route) => route.abort())
    await page.reload()
    await expect(page.getByRole('banner')).toHaveCount(0)
  }

  const shown = (page: Page) =>
    page.evaluate(() => ({
      mode: document.documentElement.dataset.mode ?? null,
      page: getComputedStyle(document.body).backgroundColor,
    }))

  test.beforeEach(({ allowConsoleErrors }) => allowConsoleErrors(/Failed to load resource/))

  test('dark, chosen in the user menu on the last visit', async ({ page }) => {
    await openDashboard(page)
    await pickTheme(page, 'Dark')
    await expectMode(page, 'dark')
    await reloadWithoutTheApp(page)
    expect(await shown(page)).toEqual({ mode: 'dark', page: colors.darkPage })
  })

  test('dark, from the computer, with nothing saved', async ({ page }) => {
    await computerIn(page, 'dark')
    await openDashboard(page)
    await reloadWithoutTheApp(page)
    expect(await shown(page)).toEqual({ mode: 'dark', page: colors.darkPage })
  })

  test('light, from the computer, with nothing saved', async ({ page }) => {
    await openDashboard(page)
    await reloadWithoutTheApp(page)
    expect((await shown(page)).page).toBe(colors.lightPage)
  })
})
