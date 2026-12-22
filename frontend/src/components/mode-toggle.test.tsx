import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { renderApp } from '../test-app'
import { computer } from '../test-computer'

const toggle = () => within(screen.getByRole('banner')).getByRole('button', { name: 'Dark mode' })

const pressed = () => toggle().getAttribute('aria-pressed')

const open = () => renderApp('/no-such-page', {})

test('the menu has a dark mode toggle, between the sections and Add deal', async () => {
  open()
  const banner = within(await screen.findByRole('banner'))
  const order = [
    banner.getByRole('navigation', { name: 'Sections' }),
    toggle(),
    banner.getByRole('button', { name: 'Add deal' }),
  ]
  for (const [at, one] of order.slice(1).entries())
    expect(order[at]!.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('it is pressed only while dark mode is on', async () => {
  open()
  expect(await screen.findByRole('button', { name: 'Dark mode' })).toBeTruthy()
  expect(pressed()).toBe('false')
  await userEvent.click(toggle())
  expect(pressed()).toBe('true')
})

test('with the computer in dark mode, it starts pressed', async () => {
  computer.set('(prefers-color-scheme: dark)', true)
  open()
  expect(await screen.findByRole('button', { name: 'Dark mode' })).toBeTruthy()
  expect(pressed()).toBe('true')
})

test('Space and Enter switch the mode', async () => {
  open()
  expect(await screen.findByRole('button', { name: 'Dark mode' })).toBeTruthy()
  toggle().focus()
  await userEvent.keyboard(' ')
  expect(pressed()).toBe('true')
  expect(document.documentElement.dataset.mode).toBe('dark')
  await userEvent.keyboard('{Enter}')
  expect(pressed()).toBe('false')
  expect(document.documentElement.dataset.mode).toBe('light')
})

test('focus by keyboard shows a tooltip that says Dark mode', async () => {
  open()
  const addDeal = await screen.findByRole('button', { name: 'Add deal' })
  addDeal.focus()
  await userEvent.tab({ shift: true })
  expect(toggle()).toBe(document.activeElement)
  expect((await screen.findByRole('tooltip')).textContent).toBe('Dark mode')
})

test('pointing at it shows the tooltip too', async () => {
  open()
  // A mouse crosses the menu on its way, which tells React Aria it's a pointer, not a keyboard.
  await userEvent.hover(await screen.findByRole('navigation', { name: 'Sections' }))
  await userEvent.hover(toggle())
  expect((await screen.findByRole('tooltip', {}, { timeout: 2000 })).textContent).toBe('Dark mode')
})
