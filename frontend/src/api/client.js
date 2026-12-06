import axios from 'axios'

export const TOKEN_KEY = 'hyundai_assistant_access_token'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || ''
    const isPublicAuthRequest =
      url.includes('/api/auth/login') || url.includes('/api/auth/register')

    if (error.response?.status === 401 && !isPublicAuthRequest) {
      sessionStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event('hyundai:auth-expired'))
    }

    return Promise.reject(error)
  },
)

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg).filter(Boolean).join(', ') || fallback
  }
  if (!error.response) return 'Cannot reach the API. Check that the backend is running.'
  return fallback
}

export default api
