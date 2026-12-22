import { expect, test } from './fixtures'
import {
  choose,
  column,
  dialog,
  fillDay,
  menu,
  picker,
  press,
  row,
  saved,
  timeline,
} from './helpers'

test('a deal with a new organization and contact, in one form', async ({ page }) => {
  await page.goto('/')
  await press(page, 'Add deal')
  await dialog(page).getByLabel('Name').fill('Clinic lighting')
  await picker(dialog(page), 'Organization').fill('Northside Clinic')
  await page.getByRole('option', { name: "Add 'Northside Clinic'" }).click()
  await picker(dialog(page), 'Main contact').fill('Ada Reyes')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await dialog(page).getByLabel('Value').fill('$12,500')
  await fillDay(dialog(page), 'Close date', '02/26/2027')
  await page.keyboard.press('Enter')
  await saved(page)
  await expect(page.getByText('Added Clinic lighting')).toBeVisible()

  await menu(page, 'Deals').click()
  await page.reload()
  for (const text of ['Northside Clinic', 'Ada Reyes', 'New', '$12,500', '10%', 'Feb 26']) {
    await expect(row(page, 'Clinic lighting')).toContainText(text)
  }
  await row(page, 'Clinic lighting').getByRole('link', { name: 'Ada Reyes' }).click()
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Northside Clinic')
})

test('canceling leaves nothing behind', async ({ page }) => {
  await page.goto('/organizations')
  await press(page, 'Add deal')
  await picker(dialog(page), 'Organization').fill('Northside Clinic')
  await page.getByRole('option', { name: "Add 'Northside Clinic'" }).click()
  await press(dialog(page), 'Cancel')
  await press(page.getByRole('alertdialog'), 'Close without saving')
  await saved(page)
  await page.reload()
  await expect(row(page, 'Solace Spa')).toBeVisible()
  await expect(row(page, 'Northside Clinic')).toHaveCount(0)
})

test('picking a contact fills in their organization', async ({ page }) => {
  await page.goto('/deals')
  await press(page.getByRole('banner'), 'Add deal')
  await picker(dialog(page), 'Main contact').fill('amara')
  await page.getByRole('option', { name: /Amara Singh/ }).click()
  await expect(picker(dialog(page), 'Organization')).toHaveValue('Oakhurst Medical')
})

test('the table: order, search, sort and late deals', async ({ page }) => {
  await page.goto('/deals')
  await expect(row(page, 'Dock door lighting')).toBeVisible()
  const stages = await column(page, 'Stage')
  expect([...new Set(stages)]).toEqual([
    'New',
    'Qualified',
    'Proposal',
    'Negotiation',
    'Won',
    'Lost',
  ])
  await expect(row(page, 'Dock door lighting')).toContainText('14 days late')
  await expect(row(page, 'Lighting controls')).not.toContainText('late')
  await page.getByRole('searchbox').fill('late')
  expect((await column(page, 'Name')).sort()).toEqual([
    'Brewhouse fixtures',
    'Dining room redesign',
    'Dock door lighting',
    'Packing line lighting',
  ])
  await page.getByRole('searchbox').fill('oakhurst')
  await press(page, 'Value')
  const values = (await column(page, 'Value')).map((text) => Number(text.replace(/\D/g, '')))
  expect(values).toEqual(values.toSorted((a, b) => a - b))
})

test('edit a stage in the form: probability and close date follow', async ({ page }) => {
  await page.goto('/deals')
  await press(page, 'Edit Lighting controls')
  await choose(dialog(page), 'Stage', 'Won')
  await expect(dialog(page).getByLabel('Probability')).toHaveValue('100')
  await expect(dialog(page).getByLabel('Probability')).toBeDisabled()
  await press(dialog(page), 'Save changes')
  await saved(page)
  await expect(row(page, 'Lighting controls')).toContainText('Dec 18')
  await expect(row(page, 'Lighting controls')).toContainText('100%')

  await press(page, 'Edit Lighting controls')
  await choose(dialog(page), 'Stage', 'Proposal')
  await press(dialog(page), 'Save changes')
  await expect(dialog(page)).toContainText('Choose a new expected close date')
  await fillDay(dialog(page), 'Close date', '01/29/2027')
  await press(dialog(page), 'Save changes')
  await saved(page)
  await page.reload()
  await expect(row(page, 'Lighting controls')).toContainText('50%')
  await expect(row(page, 'Lighting controls')).toContainText('Jan 29')
})

test('open one, change its stage there, and delete it', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('link', { name: 'Exterior lighting' }).click()
  const stage = page.getByRole('group', { name: 'Stage', exact: true })
  await stage.getByRole('button', { name: 'Lost' }).click()
  await expect(timeline(page).first()).toContainText('Moved from Negotiation to Lost')
  await expect(stage.getByRole('button', { name: 'Lost' })).toHaveAttribute('aria-pressed', 'true')

  await stage.getByRole('button', { name: 'Proposal' }).click()
  await press(dialog(page), 'Reopen deal')
  await expect(dialog(page)).toContainText('Choose a new expected close date')
  await fillDay(dialog(page), 'Close date', '01/29/2027')
  await press(dialog(page), 'Reopen deal')
  await saved(page)
  await expect(timeline(page).first()).toContainText('Moved from Lost to Proposal')
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Jan 29')

  await press(page, 'Delete')
  const asking = page.getByRole('alertdialog')
  await expect(asking).toContainText('Delete Exterior lighting?')
  await expect(asking).toContainText('Its 1 activity will be deleted.')
  await press(asking, 'Delete deal')
  await expect(page).toHaveURL('/deals')
  await expect(row(page, 'Lighting controls')).toBeVisible()
  await expect(row(page, 'Exterior lighting')).toHaveCount(0)
})

test('leaving with something typed asks first, by a link and by Back', async ({ page }) => {
  await page.goto('/organizations')
  await menu(page, 'Deals').click()
  await press(page, 'Edit Lighting controls')
  await dialog(page).getByLabel('Name').fill('Changed')
  await page.goBack()
  const asking = page.getByRole('alertdialog')
  await expect(asking).toContainText('Leave without saving?')
  await press(asking, 'Keep editing')
  await expect(dialog(page).getByLabel('Name')).toHaveValue('Changed')
  await expect(page).toHaveURL('/deals')
  await page.goBack()
  await press(asking, 'Leave')
  await expect(page).toHaveURL('/organizations')
  await expect(dialog(page)).toHaveCount(0)
})
