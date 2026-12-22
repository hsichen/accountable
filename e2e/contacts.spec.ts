import { expect, test } from './fixtures'
import { choose, column, dialog, menu, picker, press, row, saved } from './helpers'

test.beforeEach(({ page }) => page.goto('/contacts'))

test('add a lead at a new organization', async ({ page }) => {
  await press(page, 'Add contact')
  await dialog(page).getByLabel('Name').fill('Ada Reyes')
  await dialog(page).getByLabel('Email').fill('ada@example.com')
  await picker(dialog(page), 'Organization').fill('Northside Clinic')
  await page.getByRole('option', { name: "Add 'Northside Clinic'" }).click()
  await press(dialog(page), 'Add contact')
  await saved(page)
  await expect(row(page, 'Ada Reyes')).toContainText('Lead')
  await expect(row(page, 'Ada Reyes')).toContainText('Northside Clinic')
  await menu(page, 'Organizations').click()
  await expect(row(page, 'Northside Clinic')).toBeVisible()
})

test('a new contact shows at once, even when the search and filter would hide it', async ({
  page,
}) => {
  await page.getByRole('button', { name: /^Customers/ }).click()
  await page.getByRole('searchbox').fill('dana')
  await press(page, 'Add contact')
  await dialog(page).getByLabel('Name').fill('Zoe Adler')
  await press(dialog(page), 'Add contact')
  await saved(page)
  await expect(row(page, 'Zoe Adler')).toBeInViewport()
})

test('edit, open and delete one', async ({ page }) => {
  await press(page, 'Edit Hugo Lindgren')
  await choose(dialog(page), 'Status', 'Customer')
  await dialog(page).getByLabel('Job title').fill('Owner of two cafes')
  await press(dialog(page), 'Save changes')
  await saved(page)
  await page.reload()
  await expect(row(page, 'Hugo Lindgren')).toContainText('Owner of two cafes')
  await expect(row(page, 'Hugo Lindgren')).toContainText('Customer')

  await page.getByRole('link', { name: 'Amara Singh' }).click()
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details.getByRole('link', { name: 'Oakhurst Medical' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('Surgery wing refit')

  await press(page, 'Delete')
  const asking = page.getByRole('alertdialog')
  await expect(asking).toContainText(
    /Their 2 activities will be deleted\. Their \d+ deals will be kept, with no main contact\./,
  )
  await press(asking, 'Delete contact')
  await expect(page).toHaveURL('/contacts')
  await expect(row(page, 'Hugo Lindgren')).toBeVisible()
  await expect(row(page, 'Amara Singh')).toHaveCount(0)

  await page.goto('/deals')
  await expect(row(page, 'Surgery wing refit').getByRole('cell').nth(2)).toHaveText('')
})

test('filter by status', async ({ page }) => {
  await page.getByRole('button', { name: /^Leads/ }).click()
  expect(new Set(await column(page, 'Status'))).toEqual(new Set(['Lead']))
  const shown = await page.locator('tbody tr').count()
  await expect(page.getByRole('button', { name: /^Leads/ })).toHaveText(`Leads ${shown}`)
})

test('coming back finds the table as it was, by the menu and by Back', async ({ page }) => {
  const asItWas = async () => {
    await expect(page.getByRole('searchbox')).toHaveValue('manager')
    await expect(page.getByRole('button', { name: /^Customers/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByRole('columnheader', { name: 'Organization' })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    expect(await column(page, 'Name')).toEqual(names)
  }
  await page.getByRole('button', { name: /^Customers/ }).click()
  await page.getByRole('searchbox').fill('manager')
  await press(page, 'Organization')
  await press(page, 'Organization')
  const names = await column(page, 'Name')
  expect(names.length).toBeGreaterThan(3)

  await menu(page, 'Deals').click()
  await menu(page, 'Contacts').click()
  await asItWas()
  await page.getByRole('link', { name: names[0]!, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(names[0]!)
  await page.goBack()
  await asItWas()
})
