import { expect, test } from './fixtures'
import { searchBox, searchResults } from './helpers'

test('part of a name finds it, whatever the capitals', async ({ page }) => {
  await page.goto('/')
  for (const typed of ['vant', 'VANT']) {
    await searchBox(page).fill(typed)
    await expect(searchResults(page).first()).toContainText('Vantry Logistics')
    await expect(page.getByRole('group', { name: 'Organizations' })).toBeVisible()
  }
})

test('a contact and a deal are found by part of their name, and opening one lands on its page', async ({
  page,
}) => {
  await page.goto('/')
  await searchBox(page).fill('oyelar')
  await searchResults(page).filter({ hasText: 'Marcus Oyelaran' }).click()
  await expect(page).toHaveURL(/\/contacts\/\d+$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Marcus Oyelaran')
  await expect(searchBox(page)).toHaveValue('')

  await searchBox(page).fill('dock door')
  await searchResults(page).filter({ hasText: 'Dock door lighting' }).click()
  await expect(page).toHaveURL(/\/deals\/\d+$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dock door lighting')
})

test('the arrows and Enter open a record, and Escape closes then clears', async ({ page }) => {
  await page.goto('/')
  await searchBox(page).fill('vantry')
  await expect(searchResults(page).first()).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/organizations\/\d+$/)
  await expect(searchBox(page)).toHaveValue('')

  await searchBox(page).fill('vantry')
  await expect(searchResults(page).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(searchResults(page)).toHaveCount(0)
  await expect(searchBox(page)).toHaveValue('vantry')
  await page.keyboard.press('Escape')
  await expect(searchBox(page)).toHaveValue('')
})

test('a search with no matches says so', async ({ page }) => {
  await page.goto('/')
  await searchBox(page).fill('smith')
  await expect(page.getByText("Nothing matches 'smith'")).toBeVisible()
})

test('"Show all" opens the rest of a group in place', async ({ page }) => {
  await page.goto('/')
  await searchBox(page).fill('e')
  const organizations = page.getByRole('group', { name: 'Organizations' })
  await expect(organizations.getByRole('option')).toHaveCount(6)
  const more = organizations.getByRole('option', { name: /^Show all \d+$/ })
  const all = Number((await more.innerText()).replace(/\D/g, ''))
  await more.click()
  await expect(organizations.getByRole('option')).toHaveCount(all)
  await expect(searchBox(page)).toHaveValue('e')
})

test('clicking away keeps the text, and clicking back shows the results again', async ({
  page,
}) => {
  await page.goto('/')
  await searchBox(page).fill('vant')
  await expect(searchResults(page).first()).toContainText('Vantry Logistics')
  // A click on the page below. While the results show, the rest of the page is hidden from
  // screen readers, so it can't be found by its role.
  await page.mouse.click(720, 860)
  await expect(searchResults(page)).toHaveCount(0)
  await expect(searchBox(page)).toHaveValue('vant')
  await searchBox(page).click()
  await expect(searchResults(page).first()).toContainText('Vantry Logistics')
})
