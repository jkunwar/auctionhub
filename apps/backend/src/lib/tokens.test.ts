import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  signAccessToken,
  verifyAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  signEmailToken,
  verifyEmailToken,
  type AccessTokenPayload,
  type RefreshTokenPayload,
  type EmailTokenPayload,
} from './tokens'

const ACCESS_SECRET = 'access-secret-that-is-at-least-32-chars!!'
const REFRESH_SECRET = 'refresh-secret-that-is-at-least-32-chars!'
const EMAIL_SECRET = 'email-secret-that-is-at-least-32-chars!!!'

const ACCESS_PAYLOAD: AccessTokenPayload = {
  sub: 'user-id-abc',
  email: 'user@example.com',
  roles: ['buyer'],
  emailVerified: true,
}

const REFRESH_PAYLOAD: RefreshTokenPayload = { sub: 'user-id-abc' }

const EMAIL_PAYLOAD: EmailTokenPayload = { sub: 'user-id-abc', email: 'user@example.com' }

describe('tokens', () => {
  describe('access token', () => {
    it('round-trips payload correctly', () => {
      const token = signAccessToken(ACCESS_PAYLOAD, ACCESS_SECRET, '15m')
      const result = verifyAccessToken(token, ACCESS_SECRET)

      expect(result.sub).toBe(ACCESS_PAYLOAD.sub)
      expect(result.email).toBe(ACCESS_PAYLOAD.email)
      expect(result.roles).toEqual(ACCESS_PAYLOAD.roles)
      expect(result.emailVerified).toBe(ACCESS_PAYLOAD.emailVerified)
    })

    it('throws when verified with the wrong secret', () => {
      const token = signAccessToken(ACCESS_PAYLOAD, ACCESS_SECRET, '15m')
      expect(() => verifyAccessToken(token, 'completely-different-secret-here!')).toThrow()
    })

    it('throws for a malformed token string', () => {
      expect(() => verifyAccessToken('not.a.valid.jwt', ACCESS_SECRET)).toThrow()
    })

    it('throws for an expired token', () => {
      vi.useFakeTimers()
      const token = signAccessToken(ACCESS_PAYLOAD, ACCESS_SECRET, '1s')
      vi.advanceTimersByTime(2000)
      expect(() => verifyAccessToken(token, ACCESS_SECRET)).toThrow()
      vi.useRealTimers()
    })

    it('does not accept a refresh token signed with a different secret', () => {
      // Cross-token misuse: refresh token should not verify as access token
      const refreshToken = signRefreshToken(REFRESH_PAYLOAD, REFRESH_SECRET, '30d')
      expect(() => verifyAccessToken(refreshToken, ACCESS_SECRET)).toThrow()
    })
  })

  describe('refresh token', () => {
    it('round-trips sub correctly', () => {
      const token = signRefreshToken(REFRESH_PAYLOAD, REFRESH_SECRET, '30d')
      const result = verifyRefreshToken(token, REFRESH_SECRET)
      expect(result.sub).toBe(REFRESH_PAYLOAD.sub)
    })

    it('throws when verified with the wrong secret', () => {
      const token = signRefreshToken(REFRESH_PAYLOAD, REFRESH_SECRET, '30d')
      expect(() => verifyRefreshToken(token, 'wrong-secret-here-at-least-32chars!!')).toThrow()
    })

    it('throws for an expired token', () => {
      vi.useFakeTimers()
      const token = signRefreshToken(REFRESH_PAYLOAD, REFRESH_SECRET, '1s')
      vi.advanceTimersByTime(2000)
      expect(() => verifyRefreshToken(token, REFRESH_SECRET)).toThrow()
      vi.useRealTimers()
    })

    it('throws for a malformed token', () => {
      expect(() => verifyRefreshToken('garbage', REFRESH_SECRET)).toThrow()
    })
  })

  describe('email token', () => {
    it('round-trips sub and email correctly', () => {
      const token = signEmailToken(EMAIL_PAYLOAD, EMAIL_SECRET, '24h')
      const result = verifyEmailToken(token, EMAIL_SECRET)
      expect(result.sub).toBe(EMAIL_PAYLOAD.sub)
      expect(result.email).toBe(EMAIL_PAYLOAD.email)
    })

    it('throws when verified with the wrong secret', () => {
      const token = signEmailToken(EMAIL_PAYLOAD, EMAIL_SECRET, '24h')
      expect(() => verifyEmailToken(token, 'wrong-secret-here-at-least-32chars!!')).toThrow()
    })

    it('throws for an expired token', () => {
      vi.useFakeTimers()
      const token = signEmailToken(EMAIL_PAYLOAD, EMAIL_SECRET, '1s')
      vi.advanceTimersByTime(2000)
      expect(() => verifyEmailToken(token, EMAIL_SECRET)).toThrow()
      vi.useRealTimers()
    })

    it('rejects a verify-email token when checked with the password-reset secret (cross-purpose prevention)', () => {
      const RESET_SECRET = 'password-reset-secret-at-least-32chars!!'
      const verifyToken = signEmailToken(EMAIL_PAYLOAD, EMAIL_SECRET, '24h')
      // A token signed with EMAIL_SECRET must not be accepted by RESET_SECRET
      expect(() => verifyEmailToken(verifyToken, RESET_SECRET)).toThrow()
    })
  })
})
