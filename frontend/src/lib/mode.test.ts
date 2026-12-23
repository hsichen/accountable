import { act, renderHook } from '@testing-library/react'
import { describe, expect, onTestFinished, test, vi } from 'vitest'
import { computer } from '../test-computer'
import { savedModeKey, type Theme, useTheme } from './mode'

const darkSetting = '(prefers-color-scheme: dark)'

const computerIn = (mode: 'light' | 'dark') => computer.set(darkSetting, mode === 'dark')

function open() {
  const view = renderHook(() => useTheme())
  return {
    mode: () => view.result.current.mode,
    theme: () => view.result.current.theme,
    choose: (theme: Theme) => act(() => view.result.current.choose(theme)),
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

describe('the theme', () => {
  test('starts at System when nothing is saved', () => {
    expect(open().theme()).toBe('system')
  })

  test('a saved choice, including one from the old toggle, is the theme', () => {
    localStorage.setItem(savedModeKey, 'dark')
    expect(open().theme()).toBe('dark')
  })

  test('Light and Dark are saved and win over the computer', () => {
    computerIn('light')
    const app = open()
    app.choose('dark')
    expect(app.mode()).toBe('dark')
    expect(app.theme()).toBe('dark')
    expect(app.saved()).toBe('dark')
    computerIn('dark')
    app.choose('light')
    expect(app.mode()).toBe('light')
    expect(app.saved()).toBe('light')
  })

  test('Light stays Light even when the computer matches it', () => {
    computerIn('light')
    const app = open()
    app.choose('light')
    expect(app.saved()).toBe('light')
    expect(app.theme()).toBe('light')
  })

  test('System forgets the choice and follows the computer again', () => {
    computerIn('light')
    const app = open()
    app.choose('dark')
    app.choose('system')
    expect(app.theme()).toBe('system')
    expect(app.saved()).toBeNull()
    expect(app.mode()).toBe('light')
    act(() => computerIn('dark'))
    expect(app.mode()).toBe('dark')
  })
})

test('when storage refuses, it follows the computer and choosing still switches', () => {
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
  app.choose('light')
  expect(app.mode()).toBe('light')
})

test('the page shows the mode, by an attribute on <html>', () => {
  computerIn('light')
  const app = open()
  expect(document.documentElement.dataset.mode).toBe('light')
  app.choose('dark')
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

  test('by a choice, and not on opening', () => {
    const transition = withViewTransitions()
    const app = open()
    expect(transition).not.toHaveBeenCalled()
    app.choose('dark')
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
    app.choose('dark')
    app.choose('light')
    expect(app.mode()).toBe('light')
    // The fade to dark is still under way, after the page went back to light.
    expect(fades).toHaveLength(1)
    fades[0]!()
    expect(document.documentElement.dataset.mode).toBe('light')
  })

  test('except when the computer asks for less motion', () => {
    computer.set('(prefers-reduced-motion: reduce)', true)
    const transition = withViewTransitions()
    open().choose('dark')
    expect(transition).not.toHaveBeenCalled()
    expect(document.documentElement.dataset.mode).toBe('dark')
  })

  test('or the browser has no view transitions', () => {
    expect('startViewTransition' in document).toBe(false)
    open().choose('dark')
    expect(document.documentElement.dataset.mode).toBe('dark')
  })
})
