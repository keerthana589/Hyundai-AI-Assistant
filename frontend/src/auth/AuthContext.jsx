import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import api, { TOKEN_KEY } from '../api/client.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(sessionStorage.getItem(TOKEN_KEY)))

  const clearAuth = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY)
    setToken(null)
    setUser(null)
    setIsLoading(false)
  }, [])

  useEffect(() => {
    const handleExpired = () => clearAuth()
    window.addEventListener('hyundai:auth-expired', handleExpired)
    return () => window.removeEventListener('hyundai:auth-expired', handleExpired)
  }, [clearAuth])

  useEffect(() => {
    let active = true
    const storedToken = sessionStorage.getItem(TOKEN_KEY)

    if (!storedToken) {
      setToken(null)
      setUser(null)
      setIsLoading(false)
      return () => {
        active = false
      }
    }

    setIsLoading(true)
    api
      .get('/api/auth/me')
      .then(({ data }) => {
        if (active) {
          setToken(storedToken)
          setUser(data)
        }
      })
      .catch(() => {
        if (active) clearAuth()
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [clearAuth])

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/api/auth/login', { email, password })
    sessionStorage.setItem(TOKEN_KEY, data.access_token)

    try {
      const currentUser = await api.get('/api/auth/me')
      setToken(data.access_token)
      setUser(currentUser.data)
      return currentUser.data
    } catch (error) {
      sessionStorage.removeItem(TOKEN_KEY)
      throw error
    }
  }, [])

  const logout = useCallback(() => {
    clearAuth()
  }, [clearAuth])

  const value = useMemo(
    () => ({ token, user, isLoading, login, logout }),
    [token, user, isLoading, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
