import { expect, test } from './fixtures'
import { column, dialog, picker, press, row, saved } from './helpers'

test.beforeEach(({ page }) => page.goto('/organizations'))

test('add one, and find it after a refresh', async ({ page }) => {
  await press(page, 'Add organization')
  await expect(dialog(page).getByLabel('Name')).toBeFocused()
  await dialog(page).getByLabel('Name').fill('Northside Clinic')
  await dialog(page).getByLabel('Website').fill('northside.example.com')
  await picker(dialog(page), 'Industry').fill('Health')
  await page.getByRole('option', { name: 'Healthcare' }).click()
  await page.keyboard.press('Enter')
  await saved(page)

  await expect(row(page, 'Northside Clinic')).toBeInViewport()
  await expect(row(page, 'Northside Clinic')).toContainText('Healthcare')
  await page.reload()
  const website = row(page, 'Northside Clinic').getByRole('link', { name: 'northside.example.com' })
  await expect(website).toHaveAttribute('href', 'https://northside.example.com')
  await expect(website).toHaveAttribute('target', '_blank')
})

test('what is wrong is explained beside each field', async ({ page }) => {
  await press(page, 'Add organization')
  await dialog(page).getByLabel('Website').fill('javascript:alert(1)')
  await press(dialog(page), 'Add organization')
  await expect(dialog(page).getByLabel('Name')).toHaveAccessibleDescription('Enter a name')
  await expect(dialog(page).getByLabel('Website')).toHaveAccessibleDescription(
    'Enter a web address, such as example.com',
  )
})

test('search and sort', async ({ page }) => {
  await page.getByRole('searchbox').fill('LOGISTICS')
  await expect(page.getByRole('row')).toHaveCount(4)
  expect(await column(page, 'Name')).toEqual([
    'Marlowe Freight',
    'Pallet & Post',
    'Vantry Logistics',
  ])
  await press(page, 'Open value')
  await press(page, 'Open value')
  expect(await column(page, 'Name')).toEqual([
    'Vantry Logistics',
    'Marlowe Freight',
    'Pallet & Post',
  ])
  expect(await column(page, 'Open value')).toEqual(['$182,000', '$85,000', '$29,000'])
})

test('edit one from its row and from its page', async ({ page }) => {
  await press(page, 'Edit Solace Spa')
  await dialog(page).getByLabel('Name').fill('Solace Spa & Baths')
  await press(dialog(page), 'Save changes')
  await saved(page)
  await page.getByRole('link', { name: 'Solace Spa & Baths' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Solace Spa & Baths')

  await press(page, 'Edit')
  await dialog(page).getByLabel('Notes').fill('Quiet hours from 1 to 3.')
  await press(dialog(page), 'Save changes')
  await saved(page)
  await expect(page.getByRole('region', { name: 'Details' })).toContainText(
    'Quiet hours from 1 to 3.',
  )
})

test('open one to see and add to its contacts and deals', async ({ page }) => {
  await page.getByRole('link', { name: 'Vantry Logistics', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Contacts' }).getByRole('listitem')).toHaveCount(3)
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('Warehouse LED upgrade')

  await press(page, 'Add contact')
  await dialog(page).getByLabel('Name').fill('Ada Reyes')
  await expect(picker(dialog(page), 'Organization')).toHaveValue('Vantry Logistics')
  await press(dialog(page), 'Add contact')
  await saved(page)
  await expect(page.getByRole('region', { name: 'Contacts' })).toContainText('Ada Reyes')

  await press(page, 'Add deal here')
  await expect(picker(dialog(page), 'Organization')).toHaveValue('Vantry Logistics')
})

test('deleting one keeps its contacts and deals', async ({ page }) => {
  await press(page, 'Delete Vantry Logistics')
  const asking = page.getByRole('alertdialog')
  await expect(asking).toContainText('Delete Vantry Logistics?')
  await expect(asking).toContainText(
    /Its 3 contacts and \d+ deals will be kept, with no organization\./,
  )
  await expect(asking.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await press(asking, 'Cancel')
  await expect(row(page, 'Vantry Logistics')).toBeVisible()

  await press(page, 'Delete Vantry Logistics')
  await press(asking, 'Delete organization')
  // The focus stays in the table, ready for the next one.
  await expect(page.locator(':focus')).toHaveAccessibleName(/^Delete (?!Vantry)/)
  await expect(asking).toHaveCount(0)
  await expect(row(page, 'Vantry Logistics')).toHaveCount(0)
  await page.reload()
  await expect(row(page, 'Tidewell Dental')).toBeVisible()
  await expect(row(page, 'Vantry Logistics')).toHaveCount(0)

  await page.goto('/contacts')
  await expect(row(page, 'Joel Friedman').getByRole('cell').nth(3)).toHaveText('')
  await page.goto('/deals')
  await expect(row(page, 'Warehouse LED upgrade').getByRole('cell').nth(1)).toHaveText('')
})
