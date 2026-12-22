import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { dialog, fillDay, press, row } from '../helpers'

// To check dark mode by eye, give a folder, and every screen is also saved there in dark mode:
// DARK_SHOTS=/some/folder npx playwright test --config e2e/screens/playwright.config.ts
const darkShots = process.env.DARK_SHOTS

/**
 * Light mode is compared with its baseline, and dark mode is saved for checking by eye. Waits for
 * the fonts, so a shot never catches the fallback font. A shot of something open over the page
 * takes just the window: a full-page shot resizes it, which cancels a drag, and a dialog's shade
 * covers only the window.
 */
async function shoot(page: Page, name: string, { window = false } = {}) {
  await page.evaluate(() => document.fonts.ready)
  const dark = await page.evaluate(() => document.documentElement.dataset.mode === 'dark')
  if (dark)
    await page.screenshot({
      path: join(darkShots!, `${name}.png`),
      fullPage: !window,
      animations: 'disabled',
      caret: 'hide',
    })
  else await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: !window })
}

async function open(page: Page, address: string, ready: string) {
  await page.goto(address)
  await expect(page.getByRole('main').getByText(ready).first()).toBeVisible()
}

const card = (page: Page, name: string) =>
  page.locator('[data-deal]').filter({ hasText: name }).first()

/** Picks a card up and holds it over another, without letting go. */
async function holdOver(page: Page, name: string, over: string) {
  await card(page, name).hover()
  await page.mouse.down()
  const box = (await card(page, over).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 8, { steps: 12 })
}

async function openAddDeal(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Where our deals go' })).toBeVisible()
  await page.getByRole('banner').getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog(page).getByLabel('Name')).toBeFocused()
}

for (const mode of darkShots ? (['light', 'dark'] as const) : (['light'] as const))
  test.describe(`every screen in ${mode} mode`, () => {
    test.use({ colorScheme: mode })

    test('dashboard', async ({ page }) => {
      await open(page, '/', 'Where our deals go')
      await shoot(page, 'dashboard')
    })

    test('dashboard, with a chart tooltip and every follow-up', async ({ page }) => {
      await open(page, '/', 'Where our deals go')
      await press(page, 'Show all 10')
      const chart = page.getByRole('region', { name: 'Revenue won each month' })
      const plot = chart.locator('.recharts-surface').first()
      await plot.scrollIntoViewIfNeeded()
      const box = (await plot.boundingBox())!
      await page.mouse.move(box.x + box.width - 28, box.y + box.height / 2)
      await expect(chart.getByText(/Dec 2026:/)).toBeVisible()
      await shoot(page, 'dashboard-tooltip')
    })

    test('organizations, and one organization', async ({ page }) => {
      await open(page, '/organizations', 'Vantry Logistics')
      await shoot(page, 'organizations')
      await page.getByRole('link', { name: 'Vantry Logistics', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Vantry Logistics', level: 1 })).toBeVisible()
      await shoot(page, 'organization')
    })

    test('contacts filtered to leads, and one contact', async ({ page }) => {
      // The contact first, because the table remembers its filter for the rest of the test.
      await open(page, '/contacts', 'Beatriz Lugo')
      await page.getByRole('link', { name: 'Beatriz Lugo', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Beatriz Lugo', level: 1 })).toBeVisible()
      await shoot(page, 'contact')
      await open(page, '/contacts', 'Beatriz Lugo')
      await page
        .getByRole('group', { name: 'Status' })
        .getByRole('button', { name: /^Leads/ })
        .click()
      await shoot(page, 'contacts-leads')
    })

    test('deals, and one deal', async ({ page }) => {
      await open(page, '/deals', 'Warehouse LED upgrade')
      await shoot(page, 'deals')
      await page.getByRole('link', { name: 'Warehouse LED upgrade', exact: true }).click()
      await expect(
        page.getByRole('heading', { name: 'Warehouse LED upgrade', level: 1 }),
      ).toBeVisible()
      await shoot(page, 'deal')
    })

    test('pipeline, and a card held over another column', async ({ page }) => {
      await open(page, '/pipeline', 'Warehouse LED upgrade')
      await shoot(page, 'pipeline')
      await holdOver(page, 'Warehouse LED upgrade', 'Boathouse floodlights')
      await shoot(page, 'pipeline-dragging', { window: true })
    })

    test('add deal, with a field error, the organization picker and the date picker', async ({
      page,
    }) => {
      await openAddDeal(page)
      await press(dialog(page), 'Add deal')
      await expect(dialog(page).getByText('Enter a name')).toBeVisible()
      await shoot(page, 'add-deal-error', { window: true })
      await dialog(page).getByRole('combobox', { name: 'Organization' }).fill('Va')
      await expect(page.getByRole('option').first()).toBeVisible()
      await shoot(page, 'add-deal-organization', { window: true })
      await page.keyboard.press('Escape')
      await dialog(page)
        .getByRole('group', { name: /^Close date/ })
        .getByRole('button')
        .click()
      await expect(page.getByRole('grid')).toBeVisible()
      await shoot(page, 'add-deal-date', { window: true })
    })

    test('a delete question', async ({ page }) => {
      await open(page, '/deals', 'Warehouse LED upgrade')
      await row(page, 'Warehouse LED upgrade')
        .getByRole('button', { name: /^Delete/ })
        .click()
      await expect(page.getByRole('alertdialog')).toBeVisible()
      await shoot(page, 'delete', { window: true })
    })

    test('the reopen dialog', async ({ page }) => {
      await open(page, '/pipeline', 'Loading bay lights')
      await holdOver(page, 'Loading bay lights', 'Boathouse floodlights')
      await page.mouse.up()
      await expect(dialog(page)).toContainText('When do you expect it to close now?')
      await shoot(page, 'reopen', { window: true })
    })

    test('a toast', async ({ page }) => {
      await openAddDeal(page)
      await dialog(page).getByLabel('Name').fill('Foyer lights')
      await dialog(page).getByLabel('Value').fill('9000')
      await fillDay(dialog(page), 'Close date', '02/26/2027')
      await press(dialog(page), 'Add deal')
      await expect(page.getByText('Added Foyer lights')).toBeVisible()
      await shoot(page, 'toast', { window: true })
    })

    test('no matches', async ({ page }) => {
      await open(page, '/contacts', 'Beatriz Lugo')
      await page.getByRole('searchbox').fill('zebra')
      await expect(page.getByText("No contacts match 'zebra'")).toBeVisible()
      await shoot(page, 'no-matches')
    })

    test("Accountable isn't responding", async ({ page, allowConsoleErrors }) => {
      allowConsoleErrors(/Failed to load resource/)
      await page.route('**/api/**', (route) => route.abort())
      await page.goto('/')
      await expect(async () => {
        await page.clock.runFor(800)
        await expect(page.getByRole('alert')).toContainText("Accountable isn't responding", {
          timeout: 50,
        })
      }).toPass()
      await shoot(page, 'not-responding')
    })

    test('a record that no longer exists, and an address with no page', async ({
      page,
      allowConsoleErrors,
    }) => {
      allowConsoleErrors(/404/)
      await page.goto('/deals/9999')
      await expect(page.getByText('This deal no longer exists')).toBeVisible()
      await shoot(page, 'missing-record')
      await page.goto('/no-such-page')
      await expect(page.getByText("There's no page at this address")).toBeVisible()
      await shoot(page, 'no-page')
    })
  })

// The pictures for docs/changes/dark-mode, written on every run.
test.describe('the saved pictures', () => {
  const folder = join(import.meta.dirname, '..', '..', 'docs', 'changes', 'dark-mode')
  for (const mode of ['light', 'dark'] as const)
    for (const [screen, address, ready] of [
      ['dashboard', '/', 'Where our deals go'],
      ['pipeline', '/pipeline', 'Warehouse LED upgrade'],
    ] as const)
      test(`${screen} in ${mode} mode`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: mode })
        await open(page, address, ready)
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({
          path: join(folder, `${screen}-${mode}.png`),
          fullPage: true,
          animations: 'disabled',
        })
      })
})
