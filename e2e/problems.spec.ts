import type { APIRequestContext, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { dialog, menu, picker, press, row, saved } from './helpers'

const screens = ['/', '/organizations', '/contacts', '/deals', '/pipeline']

const stop = (page: Page) => page.route('**/api/**', (route) => route.abort())
const start = (page: Page) => page.unroute('**/api/**')

/** Deletes every record of every kind. */
async function deleteEverything(api: APIRequestContext) {
  for (const kind of ['deals', 'contacts', 'organizations']) {
    const records = (await (await api.get(`/api/${kind}`)).json()) as { id: number }[]
    for (const { id } of records) await api.delete(`/api/${kind}/${id}`)
  }
}

// How far the page scrolls sideways: above 0 means it does. It can be below 0 where Chrome hides
// its scrollbars, as on Linux without a screen: the page leaves room for one (scrollbar-gutter),
// but the window's width doesn't lose it. So the tests below expect at most 0 rather than exactly
// 0, a looser check that the person agreed to on December 22, 2026.
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const path of screens) {
  test(`with the app stopped, ${path} says so and can try again`, async ({
    page,
    allowConsoleErrors,
  }) => {
    allowConsoleErrors(/Failed to load resource/)
    await stop(page)
    await page.goto(path)
    // It keeps trying for a few seconds first, which the clock can skip through.
    await expect(async () => {
      await page.clock.runFor(800)
      await expect(page.getByRole('alert')).toContainText("Accountable isn't responding", {
        timeout: 50,
      })
    }).toPass()
    await start(page)
    await press(page, 'Try again')
    await expect(page.getByRole('alert').filter({ hasText: "isn't responding" })).toHaveCount(0)
    await expect(page.getByRole('main')).toContainText(/Vantry Logistics|Harbor & Pine Hotels/)
  })
}

test('with the app stopped, nothing typed in a form is lost', async ({
  page,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/Failed to load resource/)
  await page.goto('/organizations')
  await press(page, 'Add organization')
  await dialog(page).getByLabel('Name').fill('Northside Clinic')
  await stop(page)
  await press(dialog(page), 'Add organization')
  await expect(dialog(page).getByRole('alert')).toContainText("Accountable isn't responding")
  await expect(dialog(page).getByLabel('Name')).toHaveValue('Northside Clinic')
  await start(page)
  await press(dialog(page), 'Add organization')
  await saved(page)
  await expect(row(page, 'Northside Clinic')).toBeVisible()
})

test('with the app stopped, a tick comes undone and says why', async ({
  page,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/Failed to load resource/)
  await page.goto('/')
  const box = page.getByRole('checkbox', { name: 'Done: Send the revised quote' })
  await expect(box).toBeVisible()
  await stop(page)
  await box.click()
  await expect(page.getByRole('region', { name: 'Follow-ups' }).getByRole('alert')).toContainText(
    "isn't responding",
  )
  await expect(box).not.toBeChecked()
})

for (const [kind, table] of [
  ['organization', 'Organizations'],
  ['contact', 'Contacts'],
  ['deal', 'Deals'],
]) {
  test(`a missing ${kind} says so and links back`, async ({ page, allowConsoleErrors }) => {
    allowConsoleErrors(/404/)
    for (const id of ['9999', 'nonsense']) {
      await page.goto(`/${kind}s/${id}`)
      await expect(page.getByText(`This ${kind} no longer exists`)).toBeVisible()
    }
    await page.getByRole('link', { name: `Go to ${table}` }).click()
    await expect(page.getByRole('heading', { name: table, level: 1 })).toBeVisible()
  })
}

test('no matches says what was searched for, and can be cleared', async ({ page }) => {
  for (const kind of ['organizations', 'contacts', 'deals']) {
    await page.goto(`/${kind}`)
    await page.getByRole('searchbox').fill('zebra')
    await expect(page.getByText(`No ${kind} match 'zebra'`)).toBeVisible()
    await page
      .getByRole('main')
      .getByRole('button', { name: /^Clear search/ })
      .last()
      .click()
    await expect(page.getByRole('searchbox')).toHaveValue('')
    await expect(page.locator('tbody tr').first()).toBeVisible()
  }
})

test('with no data at all, every screen says what goes there', async ({ page, api }) => {
  await deleteEverything(api)
  const messages = {
    '/organizations': 'The companies you do business with go here',
    '/contacts': 'The people you deal with go here',
    '/deals': 'Your potential sales go here',
    '/pipeline': 'Your deals go here, in a column for each stage',
    '/': 'No deals have been added in the last 12 months',
  }
  for (const [path, message] of Object.entries(messages)) {
    await page.goto(path)
    await expect(page.getByText(message)).toBeVisible()
    await expect(page.getByRole('main').getByRole('button', { name: /^Add/ })).toBeVisible()
  }
  const main = page.getByRole('main')
  await expect(main).toContainText('Nothing to follow up')
  await expect(main).toContainText('No deals won in the last 12 months')
  await expect(main).not.toContainText(/NaN|undefined|Infinity/)

  // The first deal, with a new organization, from nothing.
  await press(main, 'Add deal')
  await dialog(page).getByLabel('Name').fill('First deal')
  await picker(dialog(page), 'Organization').fill('Northside Clinic')
  await page.getByRole('option', { name: "Add 'Northside Clinic'" }).click()
  await dialog(page).getByLabel('Value').fill('5')
  await dialog(page)
    .getByRole('group', { name: /^Close date/ })
    .getByRole('spinbutton')
    .first()
    .click()
  await page.keyboard.type('01152027')
  await press(dialog(page), 'Add deal')
  await saved(page)
  await expect(page.locator('[data-mark="New"]')).toBeVisible()
  await expect(main).toContainText('$5 still open')
})

const word = 'Lichtinstallationsgesellschaft'.repeat(7).slice(0, 200)
const odd = 'Smith & Sons <b>bold</b>'

for (const [what, name] of [
  ['a 200-character word', word],
  ['a name with symbols', odd],
] as const) {
  test(`${what} is shown as typed, and breaks no screen`, async ({ page, api }) => {
    const send = async (kind: string, data: object) =>
      (await (await api.post(`/api/${kind}`, { data })).json()) as { id: number }
    const organization = await send('organizations', { name, industry: name })
    const contact = await send('contacts', {
      name,
      job_title: name,
      status: 'Lead',
      organization_id: organization.id,
    })
    const deal = await send('deals', {
      name,
      stage: 'New',
      value: 1_000_000_000,
      close_date: '2020-01-01',
      organization_id: organization.id,
      contact_id: contact.id,
    })
    await send('activities', {
      type: 'Call',
      deal_id: deal.id,
      description: name,
      happened_at: '2026-12-18T09:30',
      follow_up_date: '2026-12-01',
      next_step: name,
    })
    await page.setViewportSize({ width: 1280, height: 900 })
    for (const path of [
      ...screens,
      `/organizations/${organization.id}`,
      `/contacts/${contact.id}`,
      `/deals/${deal.id}`,
    ]) {
      await page.goto(path)
      await expect(page.getByRole('main').getByText(name).first()).toBeVisible()
      expect(await sideways(page), path).toBeLessThanOrEqual(0)
      // Everything with the name in it stays inside its panel.
      const spilled = await page
        .getByRole('main')
        .getByText(name)
        .evaluateAll(
          (found) =>
            found.filter((one) => {
              const inside = one.getBoundingClientRect()
              const panel = (
                one.closest('td, section, li, header') ?? document.body
              ).getBoundingClientRect()
              return inside.right > panel.right + 1 || inside.left < panel.left - 1
            }).length,
        )
      expect(spilled, path).toBe(0)
    }
    await expect(page.locator('main b')).toHaveCount(0)
    await menu(page, 'Deals').click()
    await row(page, name)
      .getByRole('button', { name: /^Delete/ })
      .click()
    await expect(page.getByRole('alertdialog')).toContainText(`Delete ${name}?`)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  })
}
