import type { Page } from '@playwright/test'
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
  await expect(timeline(page).first()).toContainText(/Call added by Local user, 10:\d\d AM today/)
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

test('a half-typed follow-up date is explained, not dropped', async ({ page }) => {
  const problem = 'Enter the whole date, such as 12/28/2026'
  const log = page.getByRole('form', { name: 'Log an activity' })
  await page.getByLabel('Description').fill('They want a demo.')
  await fillDay(page, 'Follow-up date', '12/28')
  await press(page, 'Log call')
  await expect(log).toContainText(problem)
  await expect(page.getByLabel('Description')).toHaveValue('They want a demo.')
  await expect(timeline(page).filter({ hasText: 'They want a demo.' })).toHaveCount(0)

  await fillDay(page, 'Follow-up date', '12/28/2026')
  await expect(log).not.toContainText(problem)
  await press(page, 'Log call')
  await expect(timeline(page).first()).toContainText('They want a demo.')
  await expect(timeline(page).first()).toContainText('Dec 28')

  // Taking part of a saved date away doesn't quietly keep the old one.
  await timeline(page)
    .first()
    .getByRole('button', { name: /^Edit call/ })
    .click()
  await dialog(page)
    .getByRole('spinbutton', { name: /^day, Follow-up date/ })
    .click()
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await press(dialog(page), 'Save changes')
  await expect(dialog(page)).toContainText(problem)
})

test('an empty description is explained', async ({ page }) => {
  await press(page, 'Log call')
  await expect(page.getByLabel('Description')).toHaveAccessibleDescription('Enter a description')
  await expect(page.getByLabel('Description')).toBeFocused()
})

test("a deal's stage change shows on its contact's page, labeled", async ({ page }) => {
  await page
    .getByRole('group', { name: 'Stage', exact: true })
    .getByRole('button', { name: 'Won' })
    .click()
  await expect(timeline(page).first()).toContainText('Moved from Negotiation to Won')
  await page
    .getByRole('region', { name: 'Details' })
    .getByRole('link', { name: 'Joel Friedman' })
    .click()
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

test('deleting the record does not ask about what was typed in its log', async ({ page }) => {
  await page.getByLabel('Description').fill('Half a thought')
  await press(page, 'Delete')
  await press(page.getByRole('alertdialog'), 'Delete deal')
  await expect(page).toHaveURL('/deals')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)

  // Leaving any other way still asks.
  await page.getByRole('link', { name: 'Exterior lighting', exact: true }).click()
  await page.getByLabel('Description').fill('Another thought')
  await page.goBack()
  await expect(page.getByRole('alertdialog')).toContainText('Leave without saving?')
})

test('two quick ticks both stay ticked while they save', async ({ page }) => {
  for (const step of ['First step', 'Second step']) {
    await page.getByLabel('Description').fill(step)
    await fillDay(page, 'Follow-up date', '12/22/2026')
    await page.getByLabel('Next step').fill(step)
    await press(page, 'Log call')
    await expect(timeline(page).first().getByRole('checkbox', { name: step })).toBeVisible()
  }
  await page.route('**/api/activities/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    await route.continue()
  })
  const patched: string[] = []
  page.on(
    'requestfinished',
    (request) => request.method() === 'PATCH' && patched.push(request.url()),
  )
  // Notes on every frame which boxes are ticked, so a tick that comes undone for a moment is seen.
  await page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { seen })
    const look = () => {
      const boxes = [
        ...document.querySelectorAll<HTMLInputElement>(
          '[aria-label="Timeline"] li input[type=checkbox]',
        ),
      ]
      seen.push(
        boxes
          .slice(0, 2)
          .map((box) => Number(box.checked))
          .join(''),
      )
      requestAnimationFrame(look)
    }
    look()
  })
  await page.getByRole('checkbox', { name: 'Second step' }).click()
  await page.getByRole('checkbox', { name: 'First step' }).click()
  await expect.poll(() => patched.length).toBe(2)
  await page.waitForLoadState('networkidle')
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  expect(seen.filter((now, frame) => now !== seen[frame - 1])).toEqual(['00', '10', '11'])
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'First step' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Second step' })).toBeChecked()
})

test('a sample deal was added by Sample data, and moving it says who did', async ({ page }) => {
  await expect(page.getByText(/^Added by Sample data, /)).toBeVisible()
  await expect(page.getByText(/^Last changed by/)).toHaveCount(0)
  const stages = page.getByRole('group', { name: 'Stage' })
  const now = await stages.getByRole('button', { pressed: true }).textContent()
  await stages
    .getByRole('button', { name: now === 'Proposal' ? 'Negotiation' : 'Proposal' })
    .click()
  await expect(page.getByText('Last changed by Local user, Dec 18')).toBeVisible()
})

const stagePath = (page: Page) => page.getByRole('group', { name: 'Stage' })

test('a stage change on the page can be undone later, from the timeline', async ({ page }) => {
  await stagePath(page).getByRole('button', { name: 'Proposal' }).click()
  const message = page.getByText('Moved Lighting controls to Proposal')
  await expect(message).toBeVisible()
  // The message goes after 10 seconds, but not while the pointer is over it.
  await message.hover()
  await page.clock.runFor(15_000)
  await expect(message).toBeVisible()
  await page.mouse.move(10, 10)
  await page.clock.runFor(10_100)
  await expect(message).toHaveCount(0)

  await expect(timeline(page).first()).toContainText('Moved from Negotiation to Proposal')
  await timeline(page)
    .first()
    .getByRole('button', { name: 'Undo the move from Negotiation to Proposal' })
    .click()
  await expect(stagePath(page).getByRole('button', { name: 'Negotiation' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(stagePath(page).getByRole('button', { name: 'Negotiation' })).toBeFocused()
  await expect(page.getByText('75% likely to close')).toBeVisible()
  await expect(timeline(page).first()).not.toContainText('Moved from Negotiation to Proposal')
  await expect(page.getByText('Last changed by Local user, Dec 18')).toBeVisible()
  await page.reload()
  await expect(timeline(page).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /^Undo/ })).toHaveCount(0)
})

test('a move that has been saved over since cannot be undone', async ({
  page,
  api,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/422/)
  await stagePath(page).getByRole('button', { name: 'Proposal' }).click()
  const undo = page.getByRole('button', { name: 'Undo the move from Negotiation to Proposal' })
  await expect(undo).toBeVisible()

  // Someone else edits the deal while this page still offers the undo.
  const id = page.url().split('/').pop()
  expect((await api.patch(`/api/deals/${id}`, { data: { value: 65_000 } })).ok()).toBe(true)
  await undo.click()
  await expect(page.getByRole('region', { name: 'Timeline' }).getByRole('alert')).toContainText(
    "This deal has changed since it was moved, so the move can't be undone",
  )
  await expect(stagePath(page).getByRole('button', { name: 'Proposal' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // Shown again, the page no longer offers it.
  await page.reload()
  await expect(timeline(page).first()).toContainText('Moved from Negotiation to Proposal')
  await expect(undo).toHaveCount(0)
})
