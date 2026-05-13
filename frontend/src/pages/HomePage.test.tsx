import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/auth/useAuth', () => ({
  useAuth: () => ({ user: null, isLoading: false }),
}))

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return { ...actual, useNavigate: () => vi.fn() }
})

import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('renders АгроФорма text', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )
    expect(screen.getByText(/АгроФорма 2\.0/i)).toBeInTheDocument()
  })
})
