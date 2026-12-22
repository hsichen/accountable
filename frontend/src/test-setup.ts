import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { computer } from './test-computer'

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  localStorage.clear()
  computer.reset()
  delete document.documentElement.dataset.mode
})

// jsdom has no layout, so it leaves this out.
Element.prototype.scrollIntoView = () => {}
window.scrollTo = () => {}
