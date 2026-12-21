import { expect, test } from './fixtures'
import { dialog, fillDay, menu, press, saved, timeline } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('link', { name: 'Lighting controls', exact: true }).click()
})

test('logging a call takes a description and Save', async ({ page }) => {
  await page.getByLabel('Description').fill('They want a demo.')
  await press(page, 'Log call')
  await expect(timeline(page).first()).toContainText('They want a demo.')
  await expect(timeline(page).first()).toContainText(/Call, 10:\d\d AM today/)
  await expect(page.getByLabel('Description')).toHaveValue('')
  await page.reload()
  await expect(timeline(page).first()).toContainText('They want a demo.')
})

test('a follow-up with a next step: edit it, tick it, delete it', async ({ page }) => {
  await page.getByText('Email', { exact: true }).click()
  await page.getByLabel('Description').fill('Sent the plan')
  await expect(page.getByLabel('Next step')).toHaveCount(0)
  await fillDay(page, 'Follow-up date', '12/22/2026')
  await page.getByLabel('Next step').fill('Ask what they think')
  await press(page, 'Log email')
  const entry = timeline(page).first()
  await expect(entry).toContainText('Ask what they think')
  await expect(entry).toContainText('Dec 22')

  await entry.getByRole('button', { name: /^Edit email/ }).click()
  await dialog(page).getByLabel('Next step').fill('Call about the plan')
  await press(dialog(page), 'Save changes')
  await saved(page)
  await expect(entry).toContainText('Call about the plan')

  await entry.getByRole('checkbox').check()
  await expect(entry.getByRole('checkbox')).toBeChecked()
  await page.reload()
  await expect(entry.getByRole('checkbox')).toBeChecked()

  const before = await timeline(page).count()
  await entry.getByRole('button', { name: /^Delete email/ }).click()
  await expect(page.getByRole('alertdialog')).toContainText('Delete this email?')
  await press(page.getByRole('alertdialog'), 'Delete email')
  await expect(timeline(page)).toHaveCount(before - 1)
  await expect(entry).not.toContainText('Sent the plan')
})

test('clearing the follow-up date removes the next step', async ({ page }) => {
  await page.getByLabel('Description').fill('Hello')
  await fillDay(page, 'Follow-up date', '12/22/2026')
  await expect(page.getByLabel('Next step')).toBeVisible()
  await press(page, 'Clear follow-up date')
  await expect(page.getByLabel('Next step')).toHaveCount(0)
  await press(page, 'Log call')
  await expect(timeline(page).first()).toContainText('Hello')
  await expect(timeline(page).first().getByRole('checkbox')).toHaveCount(0)
})

test('an empty description is explained', async ({ page }) => {
  await press(page, 'Log call')
  await expect(page.getByLabel('Description')).toHaveAccessibleDescription('Enter a description')
  await expect(page.getByLabel('Description')).toBeFocused()
})

test("a deal's stage change shows on its contact's page, labeled", async ({ page }) => {
  await page.getByRole('group', { name: 'Stage', exact: true }).getByRole('button', { name: 'Won' }).click()
  await expect(timeline(page).first()).toContainText('Moved from Negotiation to Won')
  await page.getByRole('region', { name: 'Details' }).getByRole('link', { name: 'Joel Friedman' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Joel Friedman')
  await expect(timeline(page).first()).toContainText('Moved from Negotiation to Won')
  await expect(timeline(page).first()).toContainText('on Lighting controls')
})

test('something typed in the log is not lost without asking', async ({ page }) => {
  await page.getByLabel('Description').fill('Half a thought')
  await menu(page, 'Contacts').click()
  await press(page.getByRole('alertdialog'), 'Keep editing')
  await expect(page.getByLabel('Description')).toHaveValue('Half a thought')
})
