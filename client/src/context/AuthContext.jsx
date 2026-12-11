import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, getErrorMessage, setAccessToken } from '../services/api'
import AuthContext from './AuthContextValue'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const handleUnauthorized = () => {
      setAccessToken(null)
      setUser(null)
    }
    window.addEventListener('crms:unauthorized', handleUnauthorized)
    api.post('/auth/refresh')
      .then(({ data }) => {
        if (!active) return
        setAccessToken(data.data.accessToken)
        setUser(data.data.user)
      })
      .catch((error) => {
        setAccessToken(null)
        if (error.response && error.response.status !== 401) {
          console.error('Unable to restore the current session:', getErrorMessage(error))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      window.removeEventListener('crms:unauthorized', handleUnauthorized)
    }
  }, [])

  const signIn = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials)
    setAccessToken(data.data.accessToken)
    setUser(data.data.user)
    return data.data.user
  }, [])

  const signOut = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      setAccessToken(null)
      setUser(null)
    }
  }, [])

  const updateUser = useCallback((nextUser) => setUser(nextUser), [])

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, updateUser }),
    [user, loading, signIn, signOut, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
