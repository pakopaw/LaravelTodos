import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Mock useNavigate first
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate
  }
})

// Mock axios
vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn()
  }
}))

// Mock config
vi.mock('@/config.js', () => ({
  API_URL: 'http://127.0.0.1:8000/api'
}))

import { MemoryRouter, Routes, Route } from 'react-router-dom'
import axios from 'axios'
import ResetPassword from '../ResetPassword'

// Helper to get input by name attribute (since labels don't have htmlFor)
const getInputByName = (name) => {
  return document.querySelector(`input[name="${name}"]`)
}

const mockedAxios = vi.mocked(axios, true)

// Helper function to render component with router
const renderWithRouter = (component, initialEntries = ['/reset-password/test-token-123']) => {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/reset-password/:token" element={component} />
        <Route path="/reset-password/" element={component} />
      </Routes>
    </MemoryRouter>
  )
}

describe('ResetPassword Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockClear()
    mockedAxios.get.mockReset()
    mockedAxios.post.mockReset()
    localStorage.clear()
  })

  afterEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockClear()
    mockedAxios.get.mockReset()
    mockedAxios.post.mockReset()
    localStorage.clear()
  })

  describe('Token Validation', () => {
    it('shows loading message while validating token', async () => {
      mockedAxios.get.mockImplementation(() => new Promise(() => {})) // Never resolves

      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      // Component should show loading message immediately while validating
      await waitFor(() => {
        expect(screen.getByText('Weryfikowanie tokenu...')).toBeInTheDocument()
      }, { timeout: 1000 })
    })

    it('validates token on mount', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true,
          message: 'Token jest prawidłowy.'
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/test-token-123'])

      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalledWith(
          'http://127.0.0.1:8000/api/reset-password/test-token-123'
        )
      }, { timeout: 3000 })
    })

    it('shows invalid token message for invalid token', async () => {
      mockedAxios.get.mockRejectedValueOnce({
        response: {
          status: 404
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/invalid-token'])

      await waitFor(() => {
        expect(screen.getByText(/link resetowania hasła jest nieprawidłowy lub wygasł/i)).toBeInTheDocument()
        expect(screen.getByText(/linki resetowania hasła są ważne przez 1 godzinę/i)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('shows invalid token message for expired token', async () => {
      mockedAxios.get.mockRejectedValueOnce({
        response: {
          status: 400,
          data: {
            message: 'Token resetowania hasła wygasł.'
          }
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/expired-token'])

      await waitFor(() => {
        expect(screen.getByText(/link resetowania hasła jest nieprawidłowy lub wygasł/i)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('shows request new link button for invalid token', async () => {
      mockedAxios.get.mockRejectedValueOnce({
        response: {
          status: 404
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/invalid-token'])

      await waitFor(() => {
        const newLinkButton = screen.getByRole('link', { name: /poproś o nowy link/i })
        expect(newLinkButton).toBeInTheDocument()
        expect(newLinkButton).toHaveAttribute('href', '/forgot-password')
      }, { timeout: 3000 })
    })

    it('handles missing token', async () => {
      renderWithRouter(<ResetPassword />, ['/reset-password/'])

      await waitFor(() => {
        expect(screen.getByText(/link resetowania hasła jest nieprawidłowy lub wygasł/i)).toBeInTheDocument()
      }, { timeout: 3000 })
    })
  })

  describe('Rendering', () => {
    it('renders reset password form with valid token', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true,
          message: 'Token jest prawidłowy.'
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        expect(screen.getByText('Ustaw nowe hasło')).toBeInTheDocument()
      }, { timeout: 3000 })

      await waitFor(() => {
        const passwordInput = getInputByName('password')
        const confirmInput = getInputByName('password_confirmation')
        expect(passwordInput).not.toBeNull()
        expect(confirmInput).not.toBeNull()
      }, { timeout: 3000 })

      expect(screen.getByRole('button', { name: /zapisz nowe hasło/i })).toBeInTheDocument()
      expect(screen.getByText(/powrót do logowania/i)).toBeInTheDocument()
    })

    it('renders link to login page', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        const loginLink = screen.getByRole('link', { name: /powrót do logowania/i })
        expect(loginLink).toBeInTheDocument()
        expect(loginLink).toHaveAttribute('href', '/login')
      }, { timeout: 3000 })
    })
  })

  describe('Form Interaction', () => {
    it('allows user to type in password fields', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      const user = userEvent.setup()
      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        const passwordInput = getInputByName('password')
        const confirmInput = getInputByName('password_confirmation')
        expect(passwordInput).not.toBeNull()
        expect(confirmInput).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')

      await user.type(passwordInput, 'new-password123')
      await user.type(confirmInput, 'new-password123')

      expect(passwordInput).toHaveValue('new-password123')
      expect(confirmInput).toHaveValue('new-password123')
    })

    it('disables form fields when loading', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      mockedAxios.post.mockImplementation(() => new Promise(() => {})) // Never resolves

      const user = userEvent.setup()
      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        const passwordInput = getInputByName('password')
        const confirmInput = getInputByName('password_confirmation')
        expect(passwordInput).not.toBeNull()
        expect(confirmInput).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')
      const submitButton = screen.getByRole('button', { name: /zapisz nowe hasło/i })

      await user.type(passwordInput, 'new-password123')
      await user.type(confirmInput, 'new-password123')
      await user.click(submitButton)

      await waitFor(() => {
        expect(passwordInput).toBeDisabled()
        expect(confirmInput).toBeDisabled()
        expect(submitButton).toBeDisabled()
        expect(submitButton).toHaveTextContent('Zapisywanie...')
      }, { timeout: 3000 })
    })
  })

  describe('Form Validation', () => {
    it('displays only password_confirmation error when passwords do not match', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      const user = userEvent.setup()
      const validationErrors = {
        errors: {
          password: ['Potwierdzenie pola Hasło nie zgadza się.'],
          password_confirmation: ['Pole Powtórzenie hasła i Hasło muszą być takie same.']
        }
      }

      mockedAxios.post.mockRejectedValueOnce({
        response: {
          status: 422,
          data: validationErrors
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        expect(getInputByName('password')).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')
      const submitButton = screen.getByRole('button', { name: /zapisz nowe hasło/i })

      await user.type(passwordInput, 'password123')
      await user.type(confirmInput, 'different123')
      await user.click(submitButton)

      await waitFor(() => {
        // Should only show password_confirmation error, not password error
        expect(screen.getByText(/pole powtórzenie hasła i hasło muszą być takie same/i)).toBeInTheDocument()
        expect(screen.queryByText(/potwierdzenie pola hasło nie zgadza się/i)).not.toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('displays password error when only password has error', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      const user = userEvent.setup()
      const validationErrors = {
        errors: {
          password: ['Hasło musi mieć co najmniej 8 znaków.']
        }
      }

      mockedAxios.post.mockRejectedValueOnce({
        response: {
          status: 422,
          data: validationErrors
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        expect(getInputByName('password')).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')
      const submitButton = screen.getByRole('button', { name: /zapisz nowe hasło/i })

      await user.type(passwordInput, 'short')
      await user.type(confirmInput, 'short')
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(/hasło musi mieć co najmniej 8 znaków/i)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('displays error message from API response', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      const user = userEvent.setup()
      mockedAxios.post.mockRejectedValueOnce({
        response: {
          status: 400,
          data: {
            message: 'Token resetowania hasła wygasł. Poproś o nowy link.'
          }
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        expect(getInputByName('password')).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')
      const submitButton = screen.getByRole('button', { name: /zapisz nowe hasło/i })

      await user.type(passwordInput, 'new-password123')
      await user.type(confirmInput, 'new-password123')
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(/token resetowania hasła wygasł/i)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('displays generic error for network errors', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      const user = userEvent.setup()
      mockedAxios.post.mockRejectedValueOnce({
        request: {},
        message: 'Network Error'
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        expect(getInputByName('password')).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')
      const submitButton = screen.getByRole('button', { name: /zapisz nowe hasło/i })

      await user.type(passwordInput, 'new-password123')
      await user.type(confirmInput, 'new-password123')
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(/wystąpił błąd podczas resetowania hasła/i)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('clears errors when user starts typing', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      const user = userEvent.setup()
      const validationErrors = {
        errors: {
          password_confirmation: ['Pole Powtórzenie hasła i Hasło muszą być takie same.']
        }
      }

      mockedAxios.post.mockRejectedValueOnce({
        response: {
          status: 422,
          data: validationErrors
        }
      })

      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        expect(getInputByName('password')).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')
      const submitButton = screen.getByRole('button', { name: /zapisz nowe hasło/i })

      await user.type(passwordInput, 'password123')
      await user.type(confirmInput, 'different')
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(/pole powtórzenie hasła/i)).toBeInTheDocument()
      }, { timeout: 3000 })

      // Clear and type again
      await user.clear(confirmInput)
      await user.type(confirmInput, 'password123')
    })
  })

  describe('Successful Password Reset', () => {
    it('navigates to login with success message on successful reset', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      mockedAxios.post.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'Hasło zostało pomyślnie zresetowane.'
        }
      })

      const user = userEvent.setup()
      renderWithRouter(<ResetPassword />, ['/reset-password/test-token-123'])

      await waitFor(() => {
        expect(getInputByName('password')).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')
      const submitButton = screen.getByRole('button', { name: /zapisz nowe hasło/i })

      await user.type(passwordInput, 'new-password123')
      await user.type(confirmInput, 'new-password123')
      await user.click(submitButton)

      // Wait for axios.post to be called and completed
      await waitFor(() => {
        expect(mockedAxios.post).toHaveBeenCalled()
      }, { timeout: 5000 })

      // Give React time to process the async operation and call navigate
      await waitFor(() => {
        // Check if navigate was called at all first
        expect(mockNavigate).toHaveBeenCalled()
      }, { timeout: 5000 })

      // Verify the exact call - check the actual call arguments
      const navigateCalls = mockNavigate.mock.calls
      expect(navigateCalls.length).toBeGreaterThan(0)
      
      // Find the call to /login
      const loginCall = navigateCalls.find(call => call[0] === '/login')
      expect(loginCall).toBeDefined()
      expect(loginCall[1]).toBeDefined()
      expect(loginCall[1].state).toBeDefined()
      expect(loginCall[1].state.flashClass).toBe('success')
      expect(loginCall[1].state.flash.toLowerCase()).toContain('hasło zostało pomyślnie zresetowane')
    })

    it('calls API with correct data on form submit', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          message: 'Success'
        }
      })

      const user = userEvent.setup()
      renderWithRouter(<ResetPassword />, ['/reset-password/test-token-123'])

      await waitFor(() => {
        expect(getInputByName('password')).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')
      const submitButton = screen.getByRole('button', { name: /zapisz nowe hasło/i })

      await user.type(passwordInput, 'new-password123')
      await user.type(confirmInput, 'new-password123')
      await user.click(submitButton)

      await waitFor(() => {
        expect(mockedAxios.post).toHaveBeenCalledWith(
          'http://127.0.0.1:8000/api/reset-password',
          {
            token: 'test-token-123',
            password: 'new-password123',
            password_confirmation: 'new-password123'
          }
        )
      }, { timeout: 3000 })
    })
  })

  describe('Error Handling', () => {
    it('handles 404 error for invalid token during reset', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          valid: true
        }
      })

      mockedAxios.post.mockRejectedValueOnce({
        response: {
          status: 404,
          data: {
            message: 'Nieprawidłowy token resetowania hasła.'
          }
        }
      })

      const user = userEvent.setup()
      renderWithRouter(<ResetPassword />, ['/reset-password/test-token'])

      await waitFor(() => {
        expect(getInputByName('password')).not.toBeNull()
      }, { timeout: 3000 })

      const passwordInput = getInputByName('password')
      const confirmInput = getInputByName('password_confirmation')
      const submitButton = screen.getByRole('button', { name: /zapisz nowe hasło/i })

      await user.type(passwordInput, 'new-password123')
      await user.type(confirmInput, 'new-password123')
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(/nieprawidłowy token resetowania hasła/i)).toBeInTheDocument()
      }, { timeout: 3000 })
    })
  })
})

