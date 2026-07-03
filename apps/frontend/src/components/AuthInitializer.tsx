'use client'

import { useEffect } from 'react'
import { useAuthStore } from '@/store/auth'
import { configureApiAuth } from '@/lib/api'

export function AuthInitializer() {
  useEffect(() => {
    configureApiAuth({
      getToken: () => useAuthStore.getState().accessToken,
      onUnauthorized: async () => {
        const refreshed = await useAuthStore.getState().refresh()
        if (!refreshed) useAuthStore.getState().clearAuth()
        return refreshed
      },
    })

    if (!useAuthStore.getState().initialized) {
      useAuthStore.getState().refresh()
    }
  }, [])

  return null
}
