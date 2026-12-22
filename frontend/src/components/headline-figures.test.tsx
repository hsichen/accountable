import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { HeadlineFigures } from './headline-figures'

test('it shows the open pipeline and expected revenue in dollars', () => {
  render(<HeadlineFigures pipeline={1_270_200} expected={318_550} />)
  const figure = (term: string) => screen.getByText(term).nextElementSibling?.textContent
  expect(figure('Open pipeline')).toBe('$1,270,200')
  expect(figure('Expected revenue')).toBe('$318,550')
})
