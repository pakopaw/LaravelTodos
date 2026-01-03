import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider, AuthContext } from '../AuthContext'
import Login from '../components/Auth/Login'
import Profile from '../components/Auth/Profile'

// Mock axios
vi.mock('axios', () => ({
  default: {
    post: vi.fn(),
    patch: vi.fn(),
    get: vi.fn()
  }
}))

// Mock config
vi.mock('@/config.js', () => ({
  API_URL: 'http://127.0.0.1:8000/api'
}))

// Mock UserMenu
vi.mock('../components/Auth/UserMenu', () => ({
  default: () => <div data-testid="user-menu">User Menu</div>
}))

// Mock useNavigate
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate
  }
})

import axios from 'axios'
const mockedAxios = vi.mocked(axios, true)

// Helper to get input by name
const getInputByName = (name) => {
  return document.querySelector(`input[name="${name}"]`)
}

describe('AuthContext Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockClear()
    localStorage.clear()
  })

  afterEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockClear()
    localStorage.clear()
  })

  describe('Login Integration', () => {
    it('updates AuthContext on successful login', async () => {
      const user = userEvent.setup()
      const mockUser = {
        id: 1,
        name: 'John Doe',
        email: 'john@example.com',
        status: 10
      }

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          token: 'test-token-123',
          user: mockUser
        }
      })

      render(
        <MemoryRouter initialEntries={['/login']}>
          <AuthProvider>
            <Login />
          </AuthProvider>
        </MemoryRouter>
      )

      const emailInput = getInputByName('email')
      const passwordInput = getInputByName('password')
      const submitButton = screen.getByRole('button', { name: /zaloguj/i })

      await user.type(emailInput, 'john@example.com')
      await user.type(passwordInput, 'password123')
      await user.click(submitButton)

      await waitFor(() => {
        expect(localStorage.getItem('token')).toBe('test-token-123')
        expect(JSON.parse(localStorage.getItem('user'))).toEqual(mockUser)
      }, { timeout: 3000 })
    })

    it('sets isAuthenticated to true after login', async () => {
      const user = userEvent.setup()
      const mockUser = {
        id: 1,
        name: 'John Doe',
        email: 'john@example.com',
        status: 10
      }

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          token: 'test-token-123',
          user: mockUser
        }
      })

      let contextValue = null
      
      function ContextChecker() {
        const ctx = require('react').useContext(AuthContext)
        require('react').useEffect(() => {
          contextValue = ctx
        }, [ctx])
        return null
      }

      render(
        <MemoryRouter initialEntries={['/login']}>
          <AuthProvider>
            <ContextChecker />
            <Login />
          </AuthProvider>
        </MemoryRouter>
      )

      const emailInput = getInputByName('email')
      const passwordInput = getInputByName('password')
      const submitButton = screen.getByRole('button', { name: /zaloguj/i })

      await user.type(emailInput, 'john@example.com')
      await user.type(passwordInput, 'password123')
      await user.click(submitButton)

      await waitFor(() => {
        expect(contextValue?.isAuthenticated).toBe(true)
        expect(contextValue?.user).toEqual(mockUser)
      }, { timeout: 3000 })
    })
  })

  describe('Profile Integration', () => {
    it('uses user from AuthContext', () => {
      const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        status: 10
      }
      localStorage.setItem('token', 'test-token')
      localStorage.setItem('user', JSON.stringify(testUser))

      render(
        <MemoryRouter initialEntries={['/profile']}>
          <AuthProvider>
            <Profile />
          </AuthProvider>
        </MemoryRouter>
      )

      expect(getInputByName('name')).toHaveValue('Test User')
      expect(getInputByName('email')).toHaveValue('test@example.com')
    })

    it('updates AuthContext when profile is updated', async () => {
      const user = userEvent.setup()
      const initialUser = {
        id: 1,
        name: 'Old Name',
        email: 'old@example.com',
        status: 10
      }
      const updatedUser = {
        id: 1,
        name: 'New Name',
        email: 'old@example.com',
        status: 10
      }

      localStorage.setItem('token', 'test-token')
      localStorage.setItem('user', JSON.stringify(initialUser))

      mockedAxios.patch.mockResolvedValueOnce({
        data: {
          user: updatedUser,
          email_changed: false
        }
      })

      let contextValue = null
      
      function ContextChecker() {
        const ctx = require('react').useContext(AuthContext)
        require('react').useEffect(() => {
          contextValue = ctx
        }, [ctx])
        return null
      }

      render(
        <MemoryRouter initialEntries={['/profile']}>
          <AuthProvider>
            <ContextChecker />
            <Profile />
          </AuthProvider>
        </MemoryRouter>
      )

      const nameInput = getInputByName('name')
      await user.clear(nameInput)
      await user.type(nameInput, 'New Name')

      const submitButton = screen.getByRole('button', { name: /zapisz zmiany/i })
      await user.click(submitButton)

      await waitFor(() => {
        expect(contextValue?.user?.name).toBe('New Name')
        expect(localStorage.getItem('user')).toBe(JSON.stringify(updatedUser))
      }, { timeout: 3000 })
    })
  })

  describe('Authentication State Persistence', () => {
    it('maintains authentication state across page reloads', () => {
      const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        status: 10
      }
      localStorage.setItem('token', 'test-token-123')
      localStorage.setItem('user', JSON.stringify(testUser))

      let contextValue = null
      
      function ContextChecker() {
        const ctx = require('react').useContext(AuthContext)
        require('react').useEffect(() => {
          contextValue = ctx
        }, [ctx])
        return null
      }

      render(
        <MemoryRouter>
          <AuthProvider>
            <ContextChecker />
          </AuthProvider>
        </MemoryRouter>
      )

      expect(contextValue?.isAuthenticated).toBe(true)
      expect(contextValue?.user).toEqual(testUser)
    })

    it('loads user from localStorage on mount', () => {
      const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        status: 10
      }
      localStorage.setItem('user', JSON.stringify(testUser))

      let contextValue = null
      
      function ContextChecker() {
        const ctx = require('react').useContext(AuthContext)
        require('react').useEffect(() => {
          contextValue = ctx
        }, [ctx])
        return null
      }

      render(
        <MemoryRouter>
          <AuthProvider>
            <ContextChecker />
          </AuthProvider>
        </MemoryRouter>
      )

      waitFor(() => {
        expect(contextValue?.user).toEqual(testUser)
      })
    })
  })

  describe('Context Sharing Across Components', () => {
    it('shares same context between Login and Profile components', () => {
      const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        status: 10
      }
      localStorage.setItem('token', 'test-token')
      localStorage.setItem('user', JSON.stringify(testUser))

      let loginContext = null
      let profileContext = null

      function LoginWithContext() {
        const ctx = require('react').useContext(AuthContext)
        require('react').useEffect(() => {
          loginContext = ctx
        }, [ctx])
        return <div>Login</div>
      }

      function ProfileWithContext() {
        const ctx = require('react').useContext(AuthContext)
        require('react').useEffect(() => {
          profileContext = ctx
        }, [ctx])
        return <div>Profile</div>
      }

      render(
        <MemoryRouter>
          <AuthProvider>
            <LoginWithContext />
            <ProfileWithContext />
          </AuthProvider>
        </MemoryRouter>
      )

      waitFor(() => {
        expect(loginContext).not.toBeNull()
        expect(profileContext).not.toBeNull()
        expect(loginContext?.user).toEqual(profileContext?.user)
        expect(loginContext?.isAuthenticated).toBe(profileContext?.isAuthenticated)
      })
    })
  })

  describe('State Updates Propagation', () => {
    it('propagates state updates to all consuming components', async () => {
      const user = userEvent.setup()
      const mockUser = {
        id: 1,
        name: 'John Doe',
        email: 'john@example.com',
        status: 10
      }

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          token: 'test-token-123',
          user: mockUser
        }
      })

      let component1Context = null
      let component2Context = null

      function Component1() {
        const ctx = require('react').useContext(AuthContext)
        require('react').useEffect(() => {
          component1Context = ctx
        }, [ctx])
        return <div>Component 1</div>
      }

      function Component2() {
        const ctx = require('react').useContext(AuthContext)
        require('react').useEffect(() => {
          component2Context = ctx
        }, [ctx])
        return <div>Component 2</div>
      }

      render(
        <MemoryRouter initialEntries={['/login']}>
          <AuthProvider>
            <Component1 />
            <Component2 />
            <Login />
          </AuthProvider>
        </MemoryRouter>
      )

      const emailInput = getInputByName('email')
      const passwordInput = getInputByName('password')
      const submitButton = screen.getByRole('button', { name: /zaloguj/i })

      await user.type(emailInput, 'john@example.com')
      await user.type(passwordInput, 'password123')
      await user.click(submitButton)

      await waitFor(() => {
        expect(component1Context?.isAuthenticated).toBe(true)
        expect(component2Context?.isAuthenticated).toBe(true)
        expect(component1Context?.user).toEqual(mockUser)
        expect(component2Context?.user).toEqual(mockUser)
      }, { timeout: 3000 })
    })
  })
})

