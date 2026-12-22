import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  sessionStorage.clear()
})

// jsdom has no layout, so it leaves this out.
Element.prototype.scrollIntoView = () => {}
window.scrollTo = () => {}
