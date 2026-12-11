import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import LoginPage from './LoginPage'

const { signIn } = vi.hoisted(() => ({ signIn: vi.fn() }))
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ signIn }) }))

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard/:role" element={<p>Dashboard loaded</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('LoginPage', () => {
  beforeEach(() => signIn.mockReset())

  it('validates required fields before making an authentication request', async () => {
    const user = userEvent.setup()
    renderLogin()

    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Enter your password')).toBeInTheDocument()
    expect(signIn).not.toHaveBeenCalled()
  })

  it('redirects an approved user to the dashboard for their role', async () => {
    const user = userEvent.setup()
    signIn.mockResolvedValue({ role: 'student' })
    renderLogin()

    await user.type(screen.getByLabelText('Campus email'), 'student@campus.edu')
    await user.type(screen.getByLabelText('Password'), 'CorrectPassword1!')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => expect(screen.getByText('Dashboard loaded')).toBeInTheDocument())
    expect(signIn).toHaveBeenCalledWith({ email: 'student@campus.edu', password: 'CorrectPassword1!' })
  })
})
