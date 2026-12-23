import type { Locator, Page } from '@playwright/test'
import { expect } from './fixtures'

export const menu = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name })

/** The table's row for a record, found by the link with its name. */
export const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) })

/** What's in one column, top to bottom. */
export async function column(page: Page, heading: string) {
  const headings = await page.getByRole('columnheader').allInnerTexts()
  const place = headings.findIndex((text) => text.trim() === heading) + 1
  return page.locator(`tbody tr td:nth-child(${place})`).allInnerTexts()
}

export const dialog = (page: Page) => page.getByRole('dialog')

/** A box to pick a record in, as opposed to the button that opens its list. */
export const picker = (within: Page | Locator, name: string) =>
  within.getByRole('combobox', { name })

export const press = (within: Page | Locator, name: string) =>
  within.getByRole('button', { name, exact: true }).click()

/** Types a day into a date box, as in "12/22/2026". */
export async function fillDay(within: Page | Locator, label: string, day: string) {
  const box = within.getByRole('group', { name: new RegExp(`^${label}`) }).first()
  await box.getByRole('spinbutton').first().click()
  await box.page().keyboard.type(day.replaceAll('/', ''))
}

export async function choose(within: Page | Locator, label: string, choice: string) {
  await within.getByRole('button', { name: new RegExp(`${label}$`) }).click()
  const page = 'page' in within ? (within as Locator).page() : (within as Page)
  await page.getByRole('option', { name: choice }).click()
}

/** The timeline's entries as text, newest first. */
export const timeline = (page: Page) =>
  page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')

/** Waits for a dialog to close, which is how a form says it saved. */
export const saved = (page: Page) => expect(page.getByRole('dialog')).toHaveCount(0)

export const userMenuButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: 'Your menu' })

/** Opens the user menu from the initials button. */
export async function openUserMenu(page: Page) {
  await userMenuButton(page).click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  return menu
}

/** Picks a theme in the user menu, then closes the menu, which stays open after a pick. */
export async function pickTheme(page: Page, theme: 'Light' | 'Dark' | 'System') {
  const menu = await openUserMenu(page)
  await menu.getByRole('menuitemradio', { name: theme }).click()
  await expect(menu.getByRole('menuitemradio', { name: theme })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
}

/** The search box in the menu bar. */
export const searchBox = (page: Page) =>
  page.getByRole('combobox', { name: 'Search organizations, contacts and deals' })

/** The results under the search box, as text, top to bottom. */
export const searchResults = (page: Page) => page.getByRole('listbox').getByRole('option')
