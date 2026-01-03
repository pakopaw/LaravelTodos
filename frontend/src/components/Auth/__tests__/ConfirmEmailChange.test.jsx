import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AuthContext } from '../../../AuthContext'
import ConfirmEmailChange from '../ConfirmEmailChange'

// Mock useNavigate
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
    get: vi.fn()
  }
}))

// Mock config
vi.mock('@/config.js', () => ({
  API_URL: 'http://127.0.0.1:8000/api'
}))

import axios from 'axios'
const mockedAxios = vi.mocked(axios, true)

// Helper function to render component with router and context
const renderWithRouterAndContext = (component, contextValue = {}, initialEntries = ['/confirm-email-change/test-token-123']) => {
  const defaultContextValue = {
    user: {
      id: 1,
      name: 'Test User',
      email: 'old@example.com',
      status: 10
    },
    setUser: vi.fn(),
    isAuthenticated: true,
    setIsAuthenticated: vi.fn(),
    ...contextValue
  }

  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthContext.Provider value={defaultContextValue}>
        <Routes>
          <Route path="/confirm-email-change/:token" element={component} />
          <Route path="/confirm-email-change/" element={component} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

describe('ConfirmEmailChange Component', () => {
  const mockSetUser = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockClear()
    localStorage.clear()
    // Mock localStorage.setItem
    vi.spyOn(Storage.prototype, 'setItem')
  })

  afterEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockClear()
    localStorage.clear()
    vi.restoreAllMocks()
  })

  describe('Rendering', () => {
    it('renders loading message', () => {
      renderWithRouterAndContext(<ConfirmEmailChange />, { setUser: mockSetUser })

      expect(screen.getByText('Potwierdzanie zmiany adresu e-mail...')).toBeInTheDocument()
    })
  })

  describe('Email Change Confirmation Flow', () => {
    it('calls API with token from URL params', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'Adres e-mail został pomyślnie zmieniony.',
          old_email: 'old@example.com',
          new_email: 'new@example.com',
          user: {
            id: 1,
            name: 'Test User',
            email: 'new@example.com',
            status: 10
          }
        }
      })

      renderWithRouterAndContext(<ConfirmEmailChange />, { setUser: mockSetUser })

      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalledWith(
          'http://127.0.0.1:8000/api/confirm-email-change/test-token-123'
        )
      }, { timeout: 3000 })
    })

    it('updates user context with new email on successful confirmation', async () => {
      const updatedUser = {
        id: 1,
        name: 'Test User',
        email: 'new@example.com',
        status: 10
      }

      mockedAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'Adres e-mail został pomyślnie zmieniony.',
          old_email: 'old@example.com',
          new_email: 'new@example.com',
          user: updatedUser
        }
      })

      renderWithRouterAndContext(<ConfirmEmailChange />, { setUser: mockSetUser })

      await waitFor(() => {
        expect(mockSetUser).toHaveBeenCalledWith(updatedUser)
      }, { timeout: 3000 })

      await waitFor(() => {
        expect(localStorage.setItem).toHaveBeenCalledWith('user', JSON.stringify(updatedUser))
      })
    })

    it('navigates to profile with success message on successful confirmation', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'Adres e-mail został pomyślnie zmieniony.',
          old_email: 'old@example.com',
          new_email: 'new@example.com',
          user: {
            id: 1,
            name: 'Test User',
            email: 'new@example.com',
            status: 10
          }
        }
      })

      renderWithRouterAndContext(<ConfirmEmailChange />, { setUser: mockSetUser })

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith(
          '/profile',
          expect.objectContaining({
            state: expect.objectContaining({
              flashClass: 'success',
              flash: 'Twój e-mail został zmieniony'
            }),
            replace: true
          })
        )
      }, { timeout: 3000 })
    })

    it('handles response without user object using fallback', async () => {
      const mockSetUser = vi.fn()
      const existingUser = {
        id: 1,
        name: 'Test User',
        email: 'old@example.com',
        status: 10
      }

      mockedAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'Adres e-mail został pomyślnie zmieniony.',
          old_email: 'old@example.com',
          new_email: 'new@example.com'
        }
      })

      renderWithRouterAndContext(<ConfirmEmailChange />, { 
        setUser: mockSetUser,
        user: existingUser
      })

      await waitFor(() => {
        const expectedUser = {
          ...existingUser,
          email: 'new@example.com'
        }
        expect(mockSetUser).toHaveBeenCalledWith(expectedUser)
      }, { timeout: 3000 })
    })
  })

  describe('Error Handling', () => {
    it('handles 404 error for invalid token', async () => {
      mockedAxios.get.mockRejectedValueOnce({
        response: {
          status: 404,
          data: {
            message: 'Nieprawidłowy lub wygasły token potwierdzający zmianę e-maila.'
          }
        }
      })

      renderWithRouterAndContext(<ConfirmEmailChange />, { setUser: mockSetUser })

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith(
          '/profile',
          expect.objectContaining({
            state: expect.objectContaining({
              flashClass: 'danger',
              flash: 'Nieprawidłowy lub wygasły token potwierdzający zmianę e-maila.'
            }),
            replace: true
          })
        )
      }, { timeout: 3000 })
    })

    it('handles 400 error for expired token', async () => {
      mockedAxios.get.mockRejectedValueOnce({
        response: {
          status: 400,
          data: {
            message: 'Token potwierdzający zmianę e-maila wygasł. Zmień e-mail ponownie w ustawieniach profilu.'
          }
        }
      })

      renderWithRouterAndContext(<ConfirmEmailChange />, { setUser: mockSetUser })

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith(
          '/profile',
          expect.objectContaining({
            state: expect.objectContaining({
              flashClass: 'danger',
              flash: 'Token potwierdzający zmianę e-maila wygasł. Zmień e-mail ponownie w ustawieniach profilu.'
            }),
            replace: true
          })
        )
      }, { timeout: 3000 })
    })

    it('handles network errors', async () => {
      mockedAxios.get.mockRejectedValueOnce({
        request: {},
        message: 'Network Error'
      })

      renderWithRouterAndContext(<ConfirmEmailChange />, { setUser: mockSetUser })

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith(
          '/profile',
          expect.objectContaining({
            state: expect.objectContaining({
              flashClass: 'danger',
              flash: 'Wystąpił błąd podczas potwierdzania zmiany e-maila!'
            }),
            replace: true
          })
        )
      }, { timeout: 3000 })
    })

    it('handles empty token by navigating to profile with error', async () => {
      renderWithRouterAndContext(
        <ConfirmEmailChange />, 
        { setUser: mockSetUser },
        ['/confirm-email-change/']
      )

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith(
          '/profile',
          expect.objectContaining({
            state: expect.objectContaining({
              flashClass: 'danger',
              flash: 'Nieprawidłowy token potwierdzający zmianę e-maila.'
            }),
            replace: true
          })
        )
      }, { timeout: 1000 })

      // Should not call API for empty token
      expect(mockedAxios.get).not.toHaveBeenCalled()
    })
  })

  describe('Preventing Double Execution', () => {
    it('prevents double execution of confirmation', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'Adres e-mail został pomyślnie zmieniony.',
          user: {
            id: 1,
            name: 'Test User',
            email: 'new@example.com',
            status: 10
          }
        }
      })

      const { rerender } = renderWithRouterAndContext(<ConfirmEmailChange />, { setUser: mockSetUser })

      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalledTimes(1)
      }, { timeout: 3000 })

      // Rerender should not trigger another API call
      rerender(
        <MemoryRouter initialEntries={['/confirm-email-change/test-token-123']}>
          <AuthContext.Provider value={{
            user: { id: 1, name: 'Test User', email: 'old@example.com', status: 10 },
            setUser: mockSetUser,
            isAuthenticated: true,
            setIsAuthenticated: vi.fn()
          }}>
            <Routes>
              <Route path="/confirm-email-change/:token" element={<ConfirmEmailChange />} />
            </Routes>
          </AuthContext.Provider>
        </MemoryRouter>
      )

      // Should still be called only once
      expect(mockedAxios.get).toHaveBeenCalledTimes(1)
    })
  })

  describe('User Context Updates', () => {
    it('updates localStorage with new user data', async () => {
      const updatedUser = {
        id: 1,
        name: 'Test User',
        email: 'new@example.com',
        status: 10
      }

      mockedAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'Adres e-mail został pomyślnie zmieniony.',
          user: updatedUser
        }
      })

      renderWithRouterAndContext(<ConfirmEmailChange />, { setUser: mockSetUser })

      await waitFor(() => {
        expect(localStorage.setItem).toHaveBeenCalledWith('user', JSON.stringify(updatedUser))
      }, { timeout: 3000 })
    })
  })
})

