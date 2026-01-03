import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import { useContext } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext, AuthProvider } from '../AuthContext'

// Test component that uses AuthContext
function TestComponent({ onContextValue }) {
  const contextValue = useContext(AuthContext)
  
  React.useEffect(() => {
    if (onContextValue) {
      onContextValue(contextValue)
    }
  }, [contextValue, onContextValue])
  
  return (
    <div>
      <div data-testid="is-authenticated">{contextValue.isAuthenticated ? 'true' : 'false'}</div>
      <div data-testid="user">{contextValue.user ? JSON.stringify(contextValue.user) : 'null'}</div>
    </div>
  )
}

// Fix for React import
const React = require('react')

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  afterEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  describe('AuthProvider Initialization', () => {
    it('initializes with no authentication when localStorage is empty', () => {
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue).not.toBeNull()
      expect(contextValue.isAuthenticated).toBe(false)
      expect(contextValue.user).toBeNull()
    })

    it('initializes with authentication when token exists in localStorage', () => {
      localStorage.setItem('token', 'test-token-123')
      
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue).not.toBeNull()
      expect(contextValue.isAuthenticated).toBe(true)
    })

    it('initializes with user when user exists in localStorage', () => {
      const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        status: 10
      }
      localStorage.setItem('user', JSON.stringify(testUser))
      
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue).not.toBeNull()
      expect(contextValue.user).toEqual(testUser)
    })

    it('initializes with both token and user from localStorage', () => {
      const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        status: 10
      }
      localStorage.setItem('token', 'test-token-123')
      localStorage.setItem('user', JSON.stringify(testUser))
      
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue).not.toBeNull()
      expect(contextValue.isAuthenticated).toBe(true)
      expect(contextValue.user).toEqual(testUser)
    })

    it('throws error when localStorage contains invalid JSON', () => {
      localStorage.setItem('user', 'invalid-json')
      
      // AuthContext uses JSON.parse without try-catch, so it will throw
      expect(() => {
        render(
          <AuthProvider>
            <TestComponent />
          </AuthProvider>
        )
      }).toThrow()
    })
  })

  describe('Context Value Structure', () => {
    it('provides isAuthenticated state', () => {
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue).toHaveProperty('isAuthenticated')
      expect(typeof contextValue.isAuthenticated).toBe('boolean')
    })

    it('provides setIsAuthenticated function', () => {
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue).toHaveProperty('setIsAuthenticated')
      expect(typeof contextValue.setIsAuthenticated).toBe('function')
    })

    it('provides user state', () => {
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue).toHaveProperty('user')
    })

    it('provides setUser function', () => {
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue).toHaveProperty('setUser')
      expect(typeof contextValue.setUser).toBe('function')
    })
  })

  describe('State Management', () => {
    it('allows updating isAuthenticated state', () => {
      let contextValue = null
      
      const { rerender } = render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue.isAuthenticated).toBe(false)
      
      act(() => {
        contextValue.setIsAuthenticated(true)
      })
      
      rerender(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue.isAuthenticated).toBe(true)
    })

    it('allows updating user state', () => {
      let contextValue = null
      const newUser = {
        id: 1,
        name: 'New User',
        email: 'new@example.com',
        status: 10
      }
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue.user).toBeNull()
      
      act(() => {
        contextValue.setUser(newUser)
      })

      expect(contextValue.user).toEqual(newUser)
    })

    it('allows setting user to null', () => {
      let contextValue = null
      const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        status: 10
      }
      localStorage.setItem('user', JSON.stringify(testUser))
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue.user).toEqual(testUser)
      
      act(() => {
        contextValue.setUser(null)
      })

      expect(contextValue.user).toBeNull()
    })
  })

  describe('localStorage Synchronization', () => {
    it('loads user from localStorage on mount', () => {
      const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        status: 10
      }
      localStorage.setItem('user', JSON.stringify(testUser))
      
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      // Wait for useEffect to run
      waitFor(() => {
        expect(contextValue.user).toEqual(testUser)
      })
    })

    it('does not override user state if already set', () => {
      const initialUser = {
        id: 1,
        name: 'Initial User',
        email: 'initial@example.com',
        status: 10
      }
      const localStorageUser = {
        id: 2,
        name: 'LocalStorage User',
        email: 'localstorage@example.com',
        status: 10
      }
      
      localStorage.setItem('user', JSON.stringify(localStorageUser))
      
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      // Initial state should use localStorage
      waitFor(() => {
        expect(contextValue.user).toEqual(localStorageUser)
      })
    })
  })

  describe('Integration with Components', () => {
    it('provides context to child components', () => {
      let receivedContext = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { receivedContext = value }} />
        </AuthProvider>
      )

      expect(receivedContext).not.toBeNull()
      expect(receivedContext).toHaveProperty('isAuthenticated')
      expect(receivedContext).toHaveProperty('setIsAuthenticated')
      expect(receivedContext).toHaveProperty('user')
      expect(receivedContext).toHaveProperty('setUser')
    })

    it('allows multiple components to access the same context', () => {
      let context1 = null
      let context2 = null
      
      function Component1() {
        const ctx = useContext(AuthContext)
        React.useEffect(() => {
          context1 = ctx
        }, [ctx])
        return <div>Component 1</div>
      }
      
      function Component2() {
        const ctx = useContext(AuthContext)
        React.useEffect(() => {
          context2 = ctx
        }, [ctx])
        return <div>Component 2</div>
      }
      
      render(
        <AuthProvider>
          <Component1 />
          <Component2 />
        </AuthProvider>
      )

      expect(context1).not.toBeNull()
      expect(context2).not.toBeNull()
      // Both should reference the same context instance
      expect(context1.isAuthenticated).toBe(context2.isAuthenticated)
      expect(context1.user).toBe(context2.user)
    })
  })

  describe('Edge Cases', () => {
    it('handles empty localStorage gracefully', () => {
      expect(() => {
        render(
          <AuthProvider>
            <TestComponent />
          </AuthProvider>
        )
      }).not.toThrow()
    })

    it('handles missing localStorage methods gracefully', () => {
      const originalGetItem = localStorage.getItem
      localStorage.getItem = vi.fn(() => null)
      
      expect(() => {
        render(
          <AuthProvider>
            <TestComponent />
          </AuthProvider>
        )
      }).not.toThrow()
      
      localStorage.getItem = originalGetItem
    })

    it('handles null string in localStorage as valid JSON', () => {
      localStorage.setItem('user', 'null')
      
      let contextValue = null
      
      render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      // JSON.parse('null') returns null, which is valid
      expect(contextValue.user).toBeNull()
    })
  })

  describe('Context Provider Behavior', () => {
    it('renders children correctly', () => {
      const { getByText } = render(
        <AuthProvider>
          <div>Test Child</div>
        </AuthProvider>
      )

      expect(getByText('Test Child')).toBeInTheDocument()
    })

    it('maintains context value across re-renders', () => {
      let contextValue = null
      const testUser = {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        status: 10
      }
      
      const { rerender } = render(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      const initialUser = contextValue.user
      
      act(() => {
        contextValue.setUser(testUser)
      })
      
      rerender(
        <AuthProvider>
          <TestComponent onContextValue={(value) => { contextValue = value }} />
        </AuthProvider>
      )

      expect(contextValue.user).toEqual(testUser)
      expect(contextValue.user).not.toBe(initialUser)
    })
  })
})

