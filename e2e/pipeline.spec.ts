import type { APIRequestContext, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { dialog, fillDay, menu, press, row, saved, timeline } from './helpers'

const column = (page: Page, stage: string) => page.getByRole('region', { name: stage, exact: true })
const heading = (page: Page, stage: string) => column(page, stage).locator('header')
const card = (page: Page, name: string) =>
  page.locator('[data-deal]').filter({ hasText: name }).first()
const names = (page: Page, stage: string) =>
  column(page, stage).locator('[data-deal] strong').allInnerTexts()
const figure = (page: Page, name: string) =>
  page.locator('dl div').filter({ hasText: name }).locator('dd')

async function open(page: Page) {
  await page.goto('/pipeline')
  await expect(card(page, 'Warehouse LED upgrade')).toBeVisible()
}

type Target = { before: string } | { endOf: string }

/** Moves the mouse as a person would, in steps, and stops over the target without letting go. */
async function dragTo(page: Page, name: string, target: Target) {
  await card(page, name).hover()
  await page.mouse.down()
  const place = async () => {
    if ('before' in target) {
      const box = (await card(page, target.before).boundingBox())!
      return { x: box.x + box.width / 2, y: box.y + 8 }
    }
    const box = (await column(page, target.endOf).locator('ol').boundingBox())!
    const last = await column(page, target.endOf)
      .locator('li')
      .last()
      .boundingBox()
      .catch(() => null)
    return {
      x: box.x + box.width / 2,
      y: Math.min(last ? last.y + last.height - 4 : box.y + 60, 880),
    }
  }
  const { x, y } = await place()
  await page.mouse.move(x, y, { steps: 12 })
}

async function drag(page: Page, name: string, target: Target) {
  await dragTo(page, name, target)
  await page.mouse.up()
}

/**
 * Presses arrow keys, letting the screen redraw after each one. When a card has to scroll, the
 * browser reports it on the next frame, and nobody can press a second key that fast.
 *
 * The test clock fakes requestAnimationFrame on a timer, so it can't tell when the screen has
 * redrawn. An IntersectionObserver reports as the browser draws a frame, so it waits for real ones.
 * Near the bottom of the window, dnd-kit also scrolls the page on a timer, which the test clock
 * runs in bursts, so it then waits until the page stops scrolling.
 */
async function arrows(page: Page, ...keys: ('Up' | 'Down' | 'Left' | 'Right')[]) {
  for (const key of keys) {
    await page.keyboard.press(`Arrow${key}`)
    await page.evaluate(async () => {
      const frame = () =>
        new Promise<void>((done) => {
          const observer = new IntersectionObserver(() => {
            observer.disconnect()
            done()
          })
          observer.observe(document.body)
        })
      await frame()
      await frame()
    })
    let before: number | null = null
    let now = await page.evaluate(() => scrollY)
    while (now !== before) {
      before = now
      await page.waitForTimeout(50)
      now = await page.evaluate(() => scrollY)
    }
  }
}

/** Deletes every deal in a stage, so its column is empty. */
async function emptyColumn(api: APIRequestContext, stage: string) {
  const deals = (await (await api.get('/api/deals')).json()) as {
    id: number
    stage: string
  }[]
  for (const deal of deals) if (deal.stage === stage) await api.delete(`/api/deals/${deal.id}`)
}

/** Notes a card's place on every frame, so a test can tell sliding from jumping. */
async function watch(page: Page, name: string) {
  const id = await card(page, name).getAttribute('data-deal')
  await page.evaluate((deal) => {
    const places: [number, number][] = []
    Object.assign(window, { places })
    const look = () => {
      const box = document.querySelector(`[data-deal="${deal}"]`)?.getBoundingClientRect()
      if (box) places.push([Math.round(box.x), Math.round(box.y)])
      requestAnimationFrame(look)
    }
    look()
  }, id)
  return async () => {
    await page.waitForTimeout(350)
    return page.evaluate(() => (window as unknown as { places: [number, number][] }).places)
  }
}

/** How many frames showed the card on its way, at neither end. */
const between = (places: [number, number][], from: number, to: number) =>
  places.filter(([x]) => x > Math.min(from, to) + 2 && x < Math.max(from, to) - 2).length

test.beforeEach(({ page }) => open(page))

test('dragging to another column changes everything at once, and it stays', async ({ page }) => {
  await expect(figure(page, 'Open pipeline')).toHaveText('$1,270,200')
  await expect(figure(page, 'Expected revenue')).toHaveText('$543,980')
  await drag(page, 'Dock door lighting', { before: 'Dining room redesign' })

  const check = async () => {
    await expect(column(page, 'Proposal')).toContainText('Dock door lighting')
    expect((await names(page, 'Proposal')).slice(0, 3)).toEqual([
      'Warehouse LED upgrade',
      'Dock door lighting',
      'Dining room redesign',
    ])
    expect(await names(page, 'Qualified')).not.toContain('Dock door lighting')
    await expect(card(page, 'Dock door lighting')).toContainText('50%')
    await expect(card(page, 'Dock door lighting')).toContainText('14 days late')
    await expect(heading(page, 'Qualified')).toContainText('$282,400')
    await expect(heading(page, 'Proposal')).toContainText('$376,500')
    await expect(figure(page, 'Open pipeline')).toHaveText('$1,270,200')
    await expect(figure(page, 'Expected revenue')).toHaveText('$553,480')
  }
  await check()
  await page.reload()
  await check()

  await menu(page, 'Deals').click()
  await expect(row(page, 'Dock door lighting')).toContainText('Proposal')
  await expect(row(page, 'Dock door lighting')).toContainText('50%')
  await row(page, 'Dock door lighting').getByRole('link', { name: 'Dock door lighting' }).click()
  await expect(timeline(page).first()).toContainText('Moved from Qualified to Proposal')
})

test('dragging within a column, up, down and to the end', async ({ page }) => {
  const before = await names(page, 'Negotiation')
  await drag(page, before[2]!, { before: before[0]! })
  const up = [before[2], before[0], before[1], ...before.slice(3)]
  expect(await names(page, 'Negotiation')).toEqual(up)
  await drag(page, up[0]!, { before: up[3]! })
  const down = [up[1], up[2], up[0], ...up.slice(3)]
  expect(await names(page, 'Negotiation')).toEqual(down)
  await drag(page, down[0]!, { endOf: 'Negotiation' })
  const end = [...down.slice(1), down[0]]
  expect(await names(page, 'Negotiation')).toEqual(end)
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect(card(page, end[0]!)).toBeVisible()
  expect(await names(page, 'Negotiation')).toEqual(end)
})

test('dragging into an empty column, and into a long one', async ({ page, api }) => {
  await emptyColumn(api, 'Proposal')
  await page.reload()
  await expect(heading(page, 'Proposal')).toContainText('$0')
  await drag(page, 'Boathouse floodlights', { endOf: 'Proposal' })
  await expect.poll(() => names(page, 'Proposal')).toEqual(['Boathouse floodlights'])

  // The last won deals are below the bottom of the window, so the page has to scroll.
  await dragTo(page, 'Exterior lighting', { endOf: 'Won' })
  await expect(async () => {
    await page.mouse.move(1110 + Math.random() * 4, 885)
    await expect(column(page, 'Won').locator('li').last()).toBeInViewport({
      ratio: 0.95,
      timeout: 100,
    })
  }).toPass({ timeout: 5_000 })
  await page.mouse.move(1110, 890, { steps: 3 })
  await page.mouse.up()
  await expect.poll(async () => (await names(page, 'Won')).at(-1)).toBe('Exterior lighting')
})

test('dropping where it started saves nothing', async ({ page }) => {
  const posts: string[] = []
  page.on('request', (request) => request.method() === 'POST' && posts.push(request.url()))
  const before = await names(page, 'Negotiation')
  await drag(page, before[1]!, { before: before[2]! })
  expect(await names(page, 'Negotiation')).toEqual(before)
  await drag(page, before.at(-1)!, { endOf: 'Negotiation' })
  expect(await names(page, 'Negotiation')).toEqual(before)
  expect(posts).toEqual([])
})

test('by keyboard alone', async ({ page }) => {
  await card(page, 'Boathouse floodlights').focus()
  await page.keyboard.press('Space')
  await expect(page.locator('[data-dragged]')).toBeVisible()
  await arrows(page, 'Right', 'Right', 'Down')
  await page.keyboard.press('Space')
  await expect
    .poll(async () => (await names(page, 'Proposal')).indexOf('Boathouse floodlights'))
    .toBe(3)
  await expect(card(page, 'Boathouse floodlights')).toBeFocused()

  // Within the column, all the way to the end and back up one.
  await page.keyboard.press('Space')
  await expect(page.locator('[data-dragged]')).toBeVisible()
  await arrows(page, ...Array(8).fill('Down'), 'Up')
  await page.keyboard.press('Space')
  await expect
    .poll(async () => (await names(page, 'Proposal')).indexOf('Boathouse floodlights'))
    .toBe(6)

  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Boathouse floodlights', level: 1 })).toBeVisible()
})

test('by keyboard into a column longer than the window', async ({ page }) => {
  await card(page, 'Maintenance, 1 year').focus()
  await page.keyboard.press('Space')
  await expect(page.locator('[data-dragged]')).toBeVisible()
  await arrows(page, 'Right', ...Array(14).fill('Down'))
  await page.keyboard.press('Space')
  await expect.poll(async () => (await names(page, 'Won')).length).toBe(14)
  await expect(column(page, 'Won').locator('[data-deal]').last()).toBeFocused()
  await expect(column(page, 'Won').locator('[data-deal]').last()).toBeInViewport({ ratio: 0.95 })
})

test('two quick drags both save, in order', async ({ page, api }) => {
  await page.route('**/move', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400))
    await route.continue()
  })
  await drag(page, 'Boathouse floodlights', { before: 'Classroom LED upgrade' })
  await drag(page, 'Boathouse floodlights', { before: 'Warehouse LED upgrade' })
  expect((await names(page, 'Proposal'))[0]).toBe('Boathouse floodlights')
  await page.waitForLoadState('networkidle')
  await expect
    .poll(async () => {
      const deals = (await (await api.get('/api/deals')).json()) as {
        name: string
        stage: string
      }[]
      return deals.find((deal) => deal.name === 'Boathouse floodlights')?.stage
    })
    .toBe('Proposal')
  await page.reload()
  await expect(card(page, 'Boathouse floodlights')).toBeVisible()
  expect((await names(page, 'Proposal'))[0]).toBe('Boathouse floodlights')
})

test('dropping on Won or Lost closes the deal today', async ({ page }) => {
  await drag(page, 'Warehouse LED upgrade', { before: 'Loading bay lights' })
  await expect(column(page, 'Won')).toContainText('Warehouse LED upgrade')
  await expect(card(page, 'Warehouse LED upgrade')).toContainText('Dec 18')
  await expect(card(page, 'Warehouse LED upgrade')).not.toContainText('%')
  await expect(heading(page, 'Won')).toContainText('$431,000')
  await drag(page, 'Cold store fixtures', { endOf: 'Lost' })
  await expect(column(page, 'Lost')).toContainText('Cold store fixtures')
  await expect(figure(page, 'Open pipeline')).toHaveText('$1,100,200')
})

test('reopening asks for a date', async ({ page }) => {
  await drag(page, 'Loading bay lights', { before: 'Boathouse floodlights' })
  await expect(dialog(page)).toContainText('When do you expect it to close now?')
  expect((await names(page, 'New'))[1]).toBe('Loading bay lights')
  await fillDay(dialog(page), 'Close date', '12/17/2026')
  await press(dialog(page), 'Reopen deal')
  await expect(dialog(page)).toContainText('Choose today or a later date')
  await fillDay(dialog(page), 'Close date', '02/12/2027')
  await press(dialog(page), 'Reopen deal')
  await saved(page)
  const reopened = column(page, 'New').locator('[data-deal]').nth(1)
  await expect(reopened).toContainText('Loading bay lights')
  await expect(reopened).toContainText('Feb 12')
  await expect(reopened).toContainText('10%')
})

test('adding a deal in a column puts it at the top', async ({ page }) => {
  await press(column(page, 'Proposal'), 'Add deal in Proposal')
  await dialog(page).getByLabel('Name').fill('Foyer lights')
  await dialog(page).getByLabel('Value').fill('9000')
  await fillDay(dialog(page), 'Close date', '02/26/2027')
  await press(dialog(page), 'Add deal')
  await saved(page)
  await expect.poll(async () => (await names(page, 'Proposal'))[0]).toBe('Foyer lights')
  await expect(heading(page, 'Proposal')).toContainText('$347,500')
})

test('a click opens the deal', async ({ page }) => {
  await card(page, 'Warehouse LED upgrade').click()
  await expect(page.getByRole('heading', { name: 'Warehouse LED upgrade', level: 1 })).toBeVisible()
})

test.describe('a card that goes back', () => {
  for (const motion of ['no-preference', 'reduce'] as const) {
    const slides = motion === 'no-preference'
    const how = slides ? 'slides' : 'jumps when less motion is wanted'

    test(`after Escape ${how}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion })
      const posts: string[] = []
      page.on('request', (request) => request.method() === 'POST' && posts.push(request.url()))
      const before = await names(page, 'New')
      const home = (await card(page, 'Boathouse floodlights').boundingBox())!
      const places = await watch(page, 'Boathouse floodlights')
      await dragTo(page, 'Boathouse floodlights', { before: 'Lighting controls' })
      await page.keyboard.press('Escape')
      const seen = await places()
      await page.mouse.up()
      expect(between(seen, home.x, home.x + 600) > 3).toBe(slides)
      expect(await names(page, 'New')).toEqual(before)
      expect((await card(page, 'Boathouse floodlights').boundingBox())!.x).toBe(home.x)
      expect(posts).toEqual([])
      await expect(page).toHaveURL(/pipeline$/)
    })

    test(`after canceling the reopen dialog ${how}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion })
      const before = await names(page, 'Won')
      const home = (await card(page, 'Loading bay lights').boundingBox())!
      await drag(page, 'Loading bay lights', { before: 'Boathouse floodlights' })
      await expect(dialog(page)).toBeVisible()
      const away = (await card(page, 'Loading bay lights').boundingBox())!
      const places = await watch(page, 'Loading bay lights')
      await press(dialog(page), 'Cancel')
      expect(between(await places(), home.x, away.x) > 3).toBe(slides)
      expect(await names(page, 'Won')).toEqual(before)
      await expect(card(page, 'Loading bay lights')).toBeFocused()
    })

    test(`after a failed save ${how}`, async ({ page, allowConsoleErrors }) => {
      allowConsoleErrors(/500/)
      await page.emulateMedia({ reducedMotion: motion })
      await page.route('**/move', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 300))
        await route.fulfill({ status: 500, body: '' })
      })
      const before = await names(page, 'New')
      const home = (await card(page, 'Boathouse floodlights').boundingBox())!
      await drag(page, 'Boathouse floodlights', { before: 'Lighting controls' })
      expect(await names(page, 'Negotiation')).toContain('Boathouse floodlights')
      const away = (await card(page, 'Boathouse floodlights').boundingBox())!
      const places = await watch(page, 'Boathouse floodlights')
      await expect(page.getByRole('alert')).toContainText("Couldn't move Boathouse floodlights")
      expect(between(await places(), home.x, away.x) > 3).toBe(slides)
      expect(await names(page, 'New')).toEqual(before)
      await expect(figure(page, 'Expected revenue')).toHaveText('$543,980')
    })
  }
})

test('a move to another column can be undone, and everything goes back', async ({ page }) => {
  const qualified = await names(page, 'Qualified')
  const home = (await card(page, 'Dock door lighting').boundingBox())!
  await drag(page, 'Dock door lighting', { before: 'Dining room redesign' })
  const message = page.getByText('Moved Dock door lighting to Proposal')
  await expect(message).toBeVisible()
  await expect(figure(page, 'Expected revenue')).toHaveText('$553,480')

  // dnd-kit stops the click that ends a drag, for 50ms after the drop.
  await page.waitForTimeout(60)
  const away = (await card(page, 'Dock door lighting').boundingBox())!
  const places = await watch(page, 'Dock door lighting')
  await press(page, 'Undo')
  expect(between(await places(), home.x, away.x) > 3).toBe(true)
  await expect(message).toHaveCount(0)
  await expect(card(page, 'Dock door lighting')).toBeFocused()

  const check = async () => {
    await expect.poll(() => names(page, 'Qualified')).toEqual(qualified)
    expect(await names(page, 'Proposal')).not.toContain('Dock door lighting')
    await expect(card(page, 'Dock door lighting')).toContainText('25%')
    await expect(heading(page, 'Qualified')).toContainText('$320,400')
    await expect(figure(page, 'Expected revenue')).toHaveText('$543,980')
  }
  await check()
  await page.reload()
  await check()
  await card(page, 'Dock door lighting').click()
  await expect(timeline(page).first()).not.toContainText('Moved from Qualified to Proposal')
})
