import { create } from 'zustand'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

export interface AuthUser {
  id: string
  email: string
  emailVerified: boolean
  roles: string[]
}

interface AuthState {
  accessToken: string | null
  user: AuthUser | null
  initialized: boolean
  setAuth: (token: string, user: AuthUser) => void
  clearAuth: () => void
  refresh: () => Promise<boolean>
}

function setSessionCookie() {
  if (typeof document !== 'undefined') {
    document.cookie = 'has_session=1; path=/; max-age=2592000; SameSite=Lax'
  }
}

function clearSessionCookie() {
  if (typeof document !== 'undefined') {
    document.cookie = 'has_session=; path=/; max-age=0; SameSite=Lax'
  }
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(base64)) as Record<string, unknown>
  } catch {
    return {}
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  initialized: false,

  setAuth: (accessToken, user) => {
    setSessionCookie()
    set({ accessToken, user })
  },

  clearAuth: () => {
    clearSessionCookie()
    set({ accessToken: null, user: null })
  },

  refresh: async () => {
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      })

      if (!res.ok) {
        clearSessionCookie()
        set({ initialized: true })
        return false
      }

      const { accessToken } = (await res.json()) as { accessToken: string }
      const payload = decodeJwtPayload(accessToken)

      const user: AuthUser = {
        id: payload.sub as string,
        email: payload.email as string,
        emailVerified: payload.emailVerified as boolean,
        roles: payload.roles as string[],
      }

      setSessionCookie()
      set({ accessToken, user, initialized: true })
      return true
    } catch {
      set({ initialized: true })
      return false
    }
  },
}))
