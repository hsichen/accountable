import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Toast } from './toast'

test('a toast shows its message, and can be dismissed', async () => {
  const onDismiss = vi.fn()
  render(<Toast onDismiss={onDismiss}>Deal added</Toast>)
  expect(screen.getByText('Deal added')).toBeTruthy()
  expect(onDismiss).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(onDismiss).toHaveBeenCalledOnce()
})
