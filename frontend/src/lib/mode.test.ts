import { act, renderHook } from '@testing-library/react'
import { describe, expect, onTestFinished, test, vi } from 'vitest'
import { computer } from '../test-computer'
import { savedModeKey, useMode } from './mode'

const darkSetting = '(prefers-color-scheme: dark)'

const computerIn = (mode: 'light' | 'dark') => computer.set(darkSetting, mode === 'dark')

function open() {
  const view = renderHook(() => useMode())
  return {
    mode: () => view.result.current.mode,
    click: () => act(() => view.result.current.toggle()),
    saved: () => localStorage.getItem(savedModeKey),
  }
}

describe('with nothing saved, it follows the computer', () => {
  test('light', () => {
    computerIn('light')
    expect(open().mode()).toBe('light')
  })

  test('dark', () => {
    computerIn('dark')
    expect(open().mode()).toBe('dark')
  })

  test('and switches at once when the computer changes', () => {
    const app = open()
    act(() => computerIn('dark'))
    expect(app.mode()).toBe('dark')
    act(() => computerIn('light'))
    expect(app.mode()).toBe('light')
  })
})

describe('a saved choice wins over the computer', () => {
  test('saved dark, computer light', () => {
    localStorage.setItem(savedModeKey, 'dark')
    computerIn('light')
    expect(open().mode()).toBe('dark')
  })

  test('saved light, computer dark', () => {
    localStorage.setItem(savedModeKey, 'light')
    computerIn('dark')
    expect(open().mode()).toBe('light')
  })

  test('and stays when the computer changes setting', () => {
    localStorage.setItem(savedModeKey, 'dark')
    const app = open()
    act(() => computerIn('dark'))
    act(() => computerIn('light'))
    expect(app.mode()).toBe('dark')
  })
})

test('a saved value it does not know counts as nothing saved', () => {
  localStorage.setItem(savedModeKey, 'sepia')
  computerIn('dark')
  expect(open().mode()).toBe('dark')
})

test('clicking saves a choice that differs from the computer, and forgets one that matches', () => {
  computerIn('light')
  const app = open()
  app.click()
  expect(app.mode()).toBe('dark')
  expect(app.saved()).toBe('dark')
  app.click()
  expect(app.mode()).toBe('light')
  expect(app.saved()).toBeNull()
})

test('with the computer dark, clicking saves light', () => {
  computerIn('dark')
  const app = open()
  app.click()
  expect(app.mode()).toBe('light')
  expect(app.saved()).toBe('light')
})

test('after clicking back to match, it follows the computer again', () => {
  computerIn('light')
  const app = open()
  app.click()
  app.click()
  act(() => computerIn('dark'))
  expect(app.mode()).toBe('dark')
})

test('when storage refuses, it follows the computer and clicking still switches', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('Storage is off')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Storage is off')
  })
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('Storage is off')
  })
  computerIn('dark')
  const app = open()
  expect(app.mode()).toBe('dark')
  app.click()
  expect(app.mode()).toBe('light')
})

test('the page shows the mode, by an attribute on <html>', () => {
  computerIn('light')
  const app = open()
  expect(document.documentElement.dataset.mode).toBe('light')
  app.click()
  expect(document.documentElement.dataset.mode).toBe('dark')
})

describe('switching fades', () => {
  function withViewTransitions() {
    const transition = vi.fn((update: () => void) => {
      update()
      return {}
    })
    Object.assign(document, { startViewTransition: transition })
    onTestFinished(() => void Reflect.deleteProperty(document, 'startViewTransition'))
    return transition
  }

  test('by the toggle, and not on opening', () => {
    const transition = withViewTransitions()
    const app = open()
    expect(transition).not.toHaveBeenCalled()
    app.click()
    expect(transition).toHaveBeenCalledOnce()
    expect(document.documentElement.dataset.mode).toBe('dark')
  })

  test('when the computer changes setting', () => {
    const transition = withViewTransitions()
    open()
    act(() => computerIn('dark'))
    expect(transition).toHaveBeenCalledOnce()
    expect(document.documentElement.dataset.mode).toBe('dark')
  })

  test('a quick switch back is not undone when the fade before it finishes', () => {
    const fades: (() => void)[] = []
    Object.assign(document, { startViewTransition: (update: () => void) => fades.push(update) })
    onTestFinished(() => void Reflect.deleteProperty(document, 'startViewTransition'))
    computerIn('light')
    document.documentElement.dataset.mode = 'light'
    const app = open()
    app.click()
    app.click()
    expect(app.mode()).toBe('light')
    // The fade to dark is still under way, after the page went back to light.
    expect(fades).toHaveLength(1)
    fades[0]!()
    expect(document.documentElement.dataset.mode).toBe('light')
  })

  test('except when the computer asks for less motion', () => {
    computer.set('(prefers-reduced-motion: reduce)', true)
    const transition = withViewTransitions()
    open().click()
    expect(transition).not.toHaveBeenCalled()
    expect(document.documentElement.dataset.mode).toBe('dark')
  })

  test('or the browser has no view transitions', () => {
    expect('startViewTransition' in document).toBe(false)
    open().click()
    expect(document.documentElement.dataset.mode).toBe('dark')
  })
})
