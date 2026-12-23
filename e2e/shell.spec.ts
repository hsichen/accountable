import { existsSync, statSync } from 'node:fs'
import { expect, test } from './fixtures'
import { realDatabase } from './environment'
import { openUserMenu, searchBox, userMenuButton } from './helpers'

const sections = [
  ['Dashboard', '/'],
  ['Organizations', '/organizations'],
  ['Contacts', '/contacts'],
  ['Deals', '/deals'],
  ['Pipeline', '/pipeline'],
] as const

test('the menu opens all five sections, and Back returns through them', async ({ page }) => {
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'Sections' })
  await expect(menu.getByRole('link')).toHaveText(sections.map(([name]) => name))
  for (const [name, address] of sections) {
    await menu.getByRole('link', { name }).click()
    await expect(page).toHaveURL(address)
    await expect(menu.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    await expect(menu.locator('[aria-current]')).toHaveCount(1)
  }
  for (const [name, address] of sections.slice(0, -1).reverse()) {
    await page.goBack()
    await expect(page).toHaveURL(address)
    await expect(menu.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
  }
  await expect(page.getByRole('button', { name: 'Add deal' })).toBeVisible()
})

test('the menu bar runs: name, the five sections, search, Add deal, your menu', async ({
  page,
}) => {
  await page.goto('/')
  const bar = page.getByRole('banner')
  const parts = [
    bar.getByRole('link', { name: 'Accountable' }),
    bar.getByRole('navigation', { name: 'Sections' }),
    searchBox(page),
    bar.getByRole('button', { name: 'Add deal' }),
    userMenuButton(page),
  ]
  const lefts = await Promise.all(parts.map(async (part) => (await part.boundingBox())!.x))
  expect(lefts).toEqual([...lefts].sort((a, b) => a - b))
})

test('the user menu shows who is signed in', async ({ page }) => {
  await page.goto('/')
  await expect(userMenuButton(page)).toHaveText('LU')
  await openUserMenu(page)
  await expect(page.getByText('Local user')).toBeVisible()
  await expect(page.getByText('local@example.com')).toBeVisible()
})

test('the fonts come from the app, and nothing is asked of any other site', async ({ page }) => {
  const elsewhere: string[] = []
  page.on('request', (request) => {
    const { protocol, hostname } = new URL(request.url())
    if (protocol.startsWith('http') && hostname !== 'localhost') elsewhere.push(request.url())
  })
  for (const [, address] of sections) await page.goto(address)
  await page.evaluate(() => document.fonts.ready)
  const loaded = await page.evaluate(() =>
    [...document.fonts]
      .filter((font) => font.status === 'loaded')
      .map((font) => font.family.replaceAll('"', '')),
  )
  expect(loaded).toContain('Instrument Sans Variable')
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain(
    'Instrument Sans Variable',
  )
  expect(elsewhere).toEqual([])
})

test('the browser and the server agree on the time', async ({ page }) => {
  await page.goto('/')
  const now = await page.evaluate(() => [
    new Date().getFullYear(),
    new Date().getMonth(),
    new Date().getDate(),
    new Date().getHours(),
  ])
  expect(now).toEqual([2026, 11, 18, 10])
})

test('the real database is not touched', async ({ page, realDatabaseBefore }) => {
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible()
  const after = existsSync(realDatabase) ? statSync(realDatabase).mtimeMs : null
  expect(after).toBe(realDatabaseBefore)
})
