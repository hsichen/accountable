import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { choose, dialog, menu, press, saved } from './helpers'

const figure = (page: Page, name: string) =>
  page.locator('dl div').filter({ hasText: name }).locator('dd')

/** One row of the funnel's figures: stage, reached, deals, still open, lost. */
const funnel = (page: Page, stage: string) =>
  page
    .getByRole('table', { name: 'Sales funnel' })
    .getByRole('row', { name: new RegExp(`^${stage} `) })
    .locator('td')

const followUps = (page: Page) => page.getByRole('region', { name: 'Follow-ups' })
const lines = (page: Page) => followUps(page).getByRole('listitem')

/** Points at this month on a chart, and reads what it says. */
async function thisMonth(page: Page, chart: string) {
  const plot = page.getByRole('region', { name: chart }).locator('.recharts-surface').first()
  await plot.scrollIntoViewIfNeeded()
  const box = (await plot.boundingBox())!
  await page.mouse.move(box.x + box.width - 28, box.y + box.height / 2)
  await expect(page.getByRole('region', { name: chart }).getByText(/Dec 2026:/)).toBeVisible()
  const text = await page
    .getByRole('region', { name: chart })
    .getByText(/Dec 2026:/)
    .innerText()
  await page.mouse.move(0, 0)
  return text
}

/** Changes a deal's stage from its page, then comes back. */
async function changeStage(page: Page, name: string, stage: string) {
  await menu(page, 'Deals').click()
  await page.getByRole('link', { name, exact: true }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await choose(dialog(page), 'Stage', stage)
  await press(dialog(page), 'Save changes')
  await saved(page)
  await menu(page, 'Dashboard').click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Where our deals go' })).toBeVisible()
})

test('the figures match the board', async ({ page }) => {
  const read = async () => [
    await figure(page, 'Open pipeline').innerText(),
    await figure(page, 'Expected revenue').innerText(),
  ]
  const here = await read()
  expect(here).toEqual(['$1,270,200', '$543,980'])
  await menu(page, 'Pipeline').click()
  await expect(page.getByRole('heading', { name: 'Pipeline' })).toBeVisible()
  expect(await read()).toEqual(here)
})

test("winning a deal raises this month's revenue and the Won block", async ({ page }) => {
  expect(await thisMonth(page, 'Revenue won each month')).toBe('Dec 2026: $71,000')
  expect(await thisMonth(page, 'Deals won each month')).toBe('Dec 2026: 3 deals won')
  await expect(funnel(page, 'Won')).toHaveText(['$787,000', '30', '$0', '$0'])
  await changeStage(page, 'Warehouse LED upgrade', 'Won')
  await expect(funnel(page, 'Won')).toHaveText(['$905,000', '31', '$0', '$0'])
  await expect(funnel(page, 'Proposal')).toHaveText(['$1,710,500', '49', '$220,500', '$150,000'])
  await expect(funnel(page, 'Negotiation')).toHaveText(['$1,340,000', '39', '$352,000', '$83,000'])
  expect(await thisMonth(page, 'Revenue won each month')).toBe('Dec 2026: $189,000')
  expect(await thisMonth(page, 'Deals won each month')).toBe('Dec 2026: 4 deals won')
  await expect(figure(page, 'Open pipeline')).toHaveText('$1,152,200')
})

test("losing a deal from Proposal adds to Proposal's lost branch", async ({ page }) => {
  await expect(funnel(page, 'Proposal')).toHaveText(['$1,710,500', '49', '$338,500', '$150,000'])
  await changeStage(page, 'Warehouse LED upgrade', 'Lost')
  await expect(funnel(page, 'Proposal')).toHaveText(['$1,710,500', '49', '$220,500', '$268,000'])
  await expect(page.getByText('$268K lost')).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first(),
  ).toContainText('Moved from Proposal to Lost')
})

test('pointing at the stream shows exact amounts, and so do the arrow keys', async ({ page }) => {
  const stream = page.getByRole('region', { name: 'Where our deals go' })
  await stream.locator('[data-mark="Qualified"]').hover()
  await expect(stream.getByRole('status')).toHaveText('$2,161,900 reached Qualified, from 62 deals')
  const branch = (await stream.locator('[data-mark="Proposal lost"] path').last().boundingBox())!
  await page.mouse.move(branch.x + branch.width - 6, branch.y + branch.height - 5)
  await expect(stream.getByRole('status')).toHaveText('$150,000 lost from Proposal')
  await page.mouse.move(0, 0)
  await expect(stream.getByRole('status')).toHaveText('')

  await page.getByRole('banner').getByRole('button', { name: 'Your menu' }).focus()
  await page.keyboard.press('Tab')
  await expect(stream.getByRole('status')).toHaveText('$2,161,900 went on to Qualified')
  await page.keyboard.press('ArrowRight')
  await expect(stream.getByRole('status')).toHaveText('$112,000 lost from New')
  await page.keyboard.press('Tab')
  await expect(stream.getByRole('status')).toHaveText('')
})

test('the stream is redrawn when the window changes size', async ({ page }) => {
  const right = async () => {
    const box = (await page.locator('[data-mark="Won"]').boundingBox())!
    return Math.round(box.x + box.width)
  }
  await page.setViewportSize({ width: 1280, height: 900 })
  await expect.poll(right).toBeLessThan(1280 - 40)
  await page.setViewportSize({ width: 1920, height: 900 })
  await expect.poll(right).toBeGreaterThan(1920 - 100)
  await expect.poll(right).toBeLessThan(1920 - 40)
})

test('follow-ups: the order, the first seven, and the rest', async ({ page }) => {
  await expect(lines(page)).toHaveCount(7)
  await expect(lines(page).nth(0)).toContainText('4 days late')
  await expect(lines(page).nth(0)).toContainText('Beatriz Lugo, Fable & Rye')
  await expect(lines(page).nth(3)).toContainText('Today')
  await expect(lines(page).nth(6)).toContainText('Jan 5')
  await press(page, 'Show all 10')
  await expect(lines(page)).toHaveCount(10)
})

test('a ticked follow-up is crossed out, and gone after leaving', async ({ page }) => {
  const box = page.getByRole('checkbox', { name: 'Done: Ask about the delivery date' })
  await box.check()
  await page.waitForLoadState('networkidle')
  await expect(lines(page).nth(1)).toContainText('Ask about the delivery date')
  await expect(lines(page).nth(1).getByRole('link')).toHaveCSS(
    'text-decoration-line',
    'line-through',
  )

  // A mistake can be undone, and it's still there after leaving.
  await box.uncheck()
  await expect(lines(page).nth(1).getByRole('link')).not.toHaveCSS(
    'text-decoration-line',
    'line-through',
  )
  await page.waitForLoadState('networkidle')
  await menu(page, 'Contacts').click()
  await menu(page, 'Dashboard').click()
  await expect(lines(page).nth(1)).toContainText('Ask about the delivery date')

  await box.check()
  await page.waitForLoadState('networkidle')
  await menu(page, 'Contacts').click()
  await menu(page, 'Dashboard').click()
  await expect(lines(page).nth(1)).toContainText('Call back about the budget')
  await expect(box).toHaveCount(0)
})

test('a new follow-up appears, and opens who it is about', async ({ page }) => {
  await lines(page).nth(0).getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Beatriz Lugo', level: 1 })).toBeVisible()
  const form = page.getByRole('region', { name: 'Timeline' })
  await form.getByLabel('Description').fill('Asked for a sample lamp.')
  await form
    .getByRole('group', { name: /^Follow-up date/ })
    .getByRole('spinbutton')
    .first()
    .click()
  await page.keyboard.type('12182026')
  await form.getByLabel('Next step').fill('Post the sample lamp')
  await press(form, 'Log call')
  await expect(form.getByRole('listitem').first()).toContainText('Asked for a sample lamp.')
  await menu(page, 'Dashboard').click()
  await expect(followUps(page)).toContainText('Post the sample lamp')
  const recent = page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()
  await expect(recent).toContainText('Asked for a sample lamp.')
  await expect(recent).toContainText('Call with Beatriz Lugo, Fable & Rye')
  await expect(recent).toContainText('today')
})
