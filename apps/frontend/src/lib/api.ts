import { ApiError } from './errors'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

type AuthConfig = {
  getToken: () => string | null
  onUnauthorized: () => Promise<boolean>
}

let authConfig: AuthConfig | null = null

export function configureApiAuth(config: AuthConfig) {
  authConfig = config
}


async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  isRetry = false,
): Promise<T> {
  const token = authConfig?.getToken() ?? null

  const response = await fetch(`${BASE_URL}/${endpoint}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  if (!response.ok) {
    if (response.status === 401 && !isRetry && authConfig && typeof window !== 'undefined' && !endpoint.startsWith('auth/')) {
      const refreshed = await authConfig.onUnauthorized()
      if (refreshed) {
        return request<T>(endpoint, options, true)
      }
    }

    const errorData = await response.json().catch(() => ({
      error: 'UNKNOWN_ERROR',
      message: 'An unexpected error occurred',
    }))

    throw new ApiError(
      errorData.error ?? 'UNKNOWN_ERROR',
      errorData.message ?? 'An unexpected error occurred',
      errorData.fields,
      response.status,
    )
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export const api = {
  get: <T>(endpoint: string, options?: RequestInit) =>
    request<T>(endpoint, { method: 'GET', ...options }),

  post: <T>(endpoint: string, body: unknown, options?: RequestInit) =>
    request<T>(endpoint, { method: 'POST', body: JSON.stringify(body), ...options }),

  put: <T>(endpoint: string, body: unknown, options?: RequestInit) =>
    request<T>(endpoint, { method: 'PUT', body: JSON.stringify(body), ...options }),

  patch: <T>(endpoint: string, body: unknown, options?: RequestInit) =>
    request<T>(endpoint, { method: 'PATCH', body: JSON.stringify(body), ...options }),

  delete: <T>(endpoint: string, options?: RequestInit) =>
    request<T>(endpoint, { method: 'DELETE', ...options }),
}
