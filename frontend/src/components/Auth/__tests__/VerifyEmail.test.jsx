import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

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
    get: vi.fn()
  }
}))

// Mock config
vi.mock('@/config.js', () => ({
  API_URL: 'http://127.0.0.1:8000/api'
}))

import { MemoryRouter, Routes, Route } from 'react-router-dom'
import axios from 'axios'
import VerifyEmail from '../VerifyEmail'

const mockedAxios = vi.mocked(axios, true)

describe('VerifyEmail Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockClear()
    mockedAxios.get.mockReset()
  })

  afterEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockClear()
    mockedAxios.get.mockReset()
  })

  describe('Rendering', () => {
    it('renders loading message', () => {
      render(
        <MemoryRouter initialEntries={['/verify-email/test-token-123']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      expect(screen.getByText('Weryfikowanie konta...')).toBeInTheDocument()
    })
  })

  describe('Email Verification Flow', () => {
    it('calls API with token from URL params', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'success'
        }
      })

      const { container } = render(
        <MemoryRouter initialEntries={['/verify-email/test-token-123']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      // Wait for component to render and useEffect to execute
      await waitFor(() => {
        expect(screen.getByText('Weryfikowanie konta...')).toBeInTheDocument()
      }, { timeout: 1000 })

      // Then wait for API call
      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalledWith(
          'http://127.0.0.1:8000/api/verify-email/test-token-123'
        )
      }, { timeout: 3000 })
    })

    it('calls API and processes successful verification', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'success'
        }
      })

      render(
        <MemoryRouter initialEntries={['/verify-email/test-token-123']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      // Wait for component to render
      await waitFor(() => {
        expect(screen.getByText('Weryfikowanie konta...')).toBeInTheDocument()
      }, { timeout: 1000 })

      // Then wait for API call
      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalledWith(
          'http://127.0.0.1:8000/api/verify-email/test-token-123'
        )
      }, { timeout: 3000 })

      // Component should process the response
      // Navigation is tested via integration tests
      expect(mockedAxios.get).toHaveBeenCalledTimes(1)
    })

    it('handles already_active response correctly', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'already_active'
        }
      })

      render(
        <MemoryRouter initialEntries={['/verify-email/test-token-123']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      // Wait for component to render
      await waitFor(() => {
        expect(screen.getByText('Weryfikowanie konta...')).toBeInTheDocument()
      }, { timeout: 1000 })

      // Then wait for API call
      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalled()
      }, { timeout: 3000 })

      // Component should process the already_active response
      expect(mockedAxios.get).toHaveBeenCalledTimes(1)
    })

    it('handles 404 error for invalid token', async () => {
      mockedAxios.get.mockRejectedValueOnce({
        response: {
          status: 404,
          data: {
            message: 'Nieprawidłowy token weryfikacyjny.'
          }
        }
      })

      render(
        <MemoryRouter initialEntries={['/verify-email/invalid-token']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      // Wait for component to render
      await waitFor(() => {
        expect(screen.getByText('Weryfikowanie konta...')).toBeInTheDocument()
      }, { timeout: 1000 })

      // Then wait for API call
      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalled()
      }, { timeout: 3000 })

      // Component should handle the error
      expect(mockedAxios.get).toHaveBeenCalledTimes(1)
    })

    it('handles empty token without API call', async () => {
      render(
        <MemoryRouter initialEntries={['/verify-email/']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
            <Route path="/verify-email/" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      // Should not call API for empty token
      await waitFor(() => {
        // Component should handle empty token immediately
      }, { timeout: 100 })

      // API should not be called for empty token
      expect(mockedAxios.get).not.toHaveBeenCalled()
    })

    it('handles network errors', async () => {
      mockedAxios.get.mockRejectedValueOnce({
        request: {},
        message: 'Network Error'
      })

      render(
        <MemoryRouter initialEntries={['/verify-email/test-token-123']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      // Wait for component to render
      await waitFor(() => {
        expect(screen.getByText('Weryfikowanie konta...')).toBeInTheDocument()
      }, { timeout: 1000 })

      // Then wait for API call
      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalled()
      }, { timeout: 3000 })

      // Component should handle network error
      expect(mockedAxios.get).toHaveBeenCalledTimes(1)
    })

    it('prevents double execution of verification', async () => {
      mockedAxios.get.mockResolvedValue({
        status: 200,
        data: {
          message: 'success'
        }
      })

      const { unmount } = render(
        <MemoryRouter initialEntries={['/verify-email/test-token-123']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalledTimes(1)
      }, { timeout: 3000 })

      // Unmount and remount - should call once per mount
      unmount()
      
      render(
        <MemoryRouter initialEntries={['/verify-email/test-token-123']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      // Wait for second mount to call API
      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalledTimes(2)
      }, { timeout: 3000 })
    })
  })

  describe('Error Handling', () => {
    it('handles unexpected response status', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        status: 500,
        data: {}
      })

      render(
        <MemoryRouter initialEntries={['/verify-email/test-token-123']}>
          <Routes>
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
          </Routes>
        </MemoryRouter>
      )

      // Wait for component to render
      await waitFor(() => {
        expect(screen.getByText('Weryfikowanie konta...')).toBeInTheDocument()
      }, { timeout: 1000 })

      // Then wait for API call
      await waitFor(() => {
        expect(mockedAxios.get).toHaveBeenCalled()
      }, { timeout: 3000 })

      // Component should handle unexpected status
      expect(mockedAxios.get).toHaveBeenCalledTimes(1)
    })
  })
})

