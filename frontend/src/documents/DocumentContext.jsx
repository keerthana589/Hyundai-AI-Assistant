import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import api, { getErrorMessage, TOKEN_KEY } from '../api/client.js'
import { useAuth } from '../auth/AuthContext.jsx'

const DocumentContext = createContext(null)

function isDashboardStats(value) {
  const fields = ['uploaded_brochures', 'processed_documents', 'extracted_chunks']
  return (
    typeof value === 'object' &&
    value !== null &&
    fields.every((field) => Number.isSafeInteger(value[field]) && value[field] >= 0)
  )
}

export function DocumentProvider({ children }) {
  const { token } = useAuth()
  const [documents, setDocuments] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [stats, setStats] = useState(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const [statsError, setStatsError] = useState('')

  const refresh = useCallback(async () => {
    if (!sessionStorage.getItem(TOKEN_KEY)) {
      setDocuments([])
      setError('')
      setIsLoading(false)
      setStats(null)
      setStatsError('')
      setStatsLoading(false)
      return
    }

    setIsLoading(true)
    setError('')
    setStats(null)
    setStatsError('')
    setStatsLoading(true)

    const [documentsResult, statsResult] = await Promise.allSettled([
      api.get('/api/documents'),
      api.get('/api/dashboard/stats'),
    ])

    if (documentsResult.status === 'fulfilled') {
      setDocuments(documentsResult.value.data)
    } else {
      setError(getErrorMessage(documentsResult.reason, 'Could not load your documents.'))
    }

    if (statsResult.status === 'fulfilled' && isDashboardStats(statsResult.value.data)) {
      setStats(statsResult.value.data)
    } else {
      setStats(null)
      setStatsError(
        statsResult.status === 'rejected'
          ? getErrorMessage(statsResult.reason, 'Could not load dashboard statistics.')
          : 'The dashboard statistics response was invalid.',
      )
    }

    setIsLoading(false)
    setStatsLoading(false)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh, token])

  const value = useMemo(
    () => ({ documents, isLoading, error, stats, statsLoading, statsError, refresh }),
    [documents, isLoading, error, stats, statsLoading, statsError, refresh],
  )

  return <DocumentContext.Provider value={value}>{children}</DocumentContext.Provider>
}

export function useDocuments() {
  const context = useContext(DocumentContext)
  if (!context) throw new Error('useDocuments must be used within DocumentProvider')
  return context
}
