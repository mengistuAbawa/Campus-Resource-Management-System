import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

let accessToken = null
let refreshRequest = null

export function setAccessToken(token) {
  accessToken = token
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config
    const isAuthEndpoint = /\/auth\/(login|register|refresh|logout|forgot-password|reset-password)/.test(request?.url || '')
    if (error.response?.status !== 401 || !request || request._retry || isAuthEndpoint) {
      return Promise.reject(error)
    }

    request._retry = true
    try {
      if (!refreshRequest) {
        refreshRequest = axios.post(`${baseURL}/auth/refresh`, {}, { withCredentials: true })
          .then((response) => {
            const token = response.data.data.accessToken
            setAccessToken(token)
            return token
          })
          .finally(() => {
            refreshRequest = null
          })
      }
      const token = await refreshRequest
      request.headers.Authorization = `Bearer ${token}`
      return api(request)
    } catch (refreshError) {
      setAccessToken(null)
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('crms:unauthorized'))
      return Promise.reject(refreshError)
    }
  },
)

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const details = error.response?.data?.error?.details
  if (Array.isArray(details) && details.length) {
    return details.map((detail) => detail.message).join('. ')
  }
  return error.response?.data?.error?.message || error.message || fallback
}
