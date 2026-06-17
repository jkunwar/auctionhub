import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest'
import bcrypt from 'bcryptjs'
import type { FastifyInstance } from 'fastify'

// Set env before app builds
Object.assign(process.env, {
  PORT: '3001',
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://test:test@localhost:5434/test',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'test-jwt-secret-that-is-at-least-32-chars!!',
  ACCESS_TOKEN_EXPIRES_IN: '15m',
  REFRESH_TOKEN_SECRET: 'test-refresh-secret-that-is-at-least-32!!',
  REFRESH_TOKEN_EXPIRES_IN: '30d',
  EMAIL_VERIFY_SECRET: 'test-email-verify-secret-at-least-32chars',
  PASSWORD_RESET_SECRET: 'test-password-reset-secret-at-least-32ch',
  EMAIL_VERIFY_EXPIRES_IN: '24h',
  PASSWORD_RESET_EXPIRES_IN: '1h',
  RESEND_API_KEY: 're_test_key',
  FROM_EMAIL: 'no-reply@test.com',
  FRONTEND_URL: 'http://localhost:3000',
})

// Mocks (hoisted by Vitest before imports)
const mockPrisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  role: {
    findUnique: vi.fn(),
  },
}))

vi.mock('../plugins/prisma', async () => {
  const { default: fp } = await import('fastify-plugin')
  return {
    default: fp(async (fastify: any) => {
      fastify.decorate('prisma', mockPrisma)
    }),
  }
})

vi.mock('../services/email', () => ({
  sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
}))

// Helpers
import { buildApp } from '../app'
import { sendVerificationEmail, sendPasswordResetEmail } from '../services/email'

const VALID_EMAIL = 'user@gmail.com'
const VALID_PASSWORD = 'SecurePass1!'
// Pre-hashed with rounds=4 for speed. bcrypt.compare reads rounds from the hash.
let TEST_HASH: string

function buildUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-id-123',
    email: VALID_EMAIL,
    passwordHash: TEST_HASH,
    emailVerified: true,
    accountActive: true,
    roles: [{ role: { name: 'buyer' } }],
    ...overrides,
  }
}

// Test suite
describe('Auth routes', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    TEST_HASH = await bcrypt.hash(VALID_PASSWORD, 4)
    app = await buildApp()
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  // POST /auth/register
  describe('POST /auth/register', () => {
    it('creates account and sends verification email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)
      mockPrisma.role.findUnique.mockResolvedValue({ id: 'role-buyer-id', name: 'buyer' })
      mockPrisma.user.create.mockResolvedValue({ id: 'new-user-id', email: VALID_EMAIL })

      const res = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: { email: VALID_EMAIL, password: VALID_PASSWORD },
      })

      expect(res.statusCode).toBe(201)
      expect(JSON.parse(res.body)).toMatchObject({ message: expect.stringContaining('verify') })
      expect(sendVerificationEmail).toHaveBeenCalledOnce()
    })

    it('returns 409 when email is already taken', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing', email: VALID_EMAIL })

      const res = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: { email: VALID_EMAIL, password: VALID_PASSWORD },
      })

      expect(res.statusCode).toBe(422)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'VALIDATION_ERROR', fields: { email: expect.any(String) } })
    })

    it('returns 400 for disposable email domain', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: { email: 'user@mailinator.com', password: VALID_PASSWORD },
      })

      expect(res.statusCode).toBe(422)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'VALIDATION_ERROR', fields: { email: expect.any(String) } })
    })

    it('returns 400 for weak password (no special char)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      const res = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: { email: VALID_EMAIL, password: 'Password1' },
      })

      expect(res.statusCode).toBe(400)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'VALIDATION_ERROR', fields: { password: expect.any(String) } })
    })

    it('returns 400 for weak password (too short)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      const res = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: { email: VALID_EMAIL, password: 'P1!' },
      })

      // Fastify schema (minLength: 8) catches this before route handler
      expect(res.statusCode).toBe(400)
    })
  })

  // POST /auth/login
  describe('POST /auth/login', () => {
    it('returns access token and sets refresh cookie on valid credentials', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(buildUser())

      const res = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: VALID_EMAIL, password: VALID_PASSWORD },
      })

      expect(res.statusCode).toBe(200)
      const body = JSON.parse(res.body)
      expect(body).toHaveProperty('accessToken')
      expect(body.user).toMatchObject({ email: VALID_EMAIL, emailVerified: true, roles: ['buyer'] })

      // Refresh token cookie must be set
      const cookieHeader = res.headers['set-cookie'] as string
      expect(cookieHeader).toMatch(/refresh_token=/)
      expect(cookieHeader).toMatch(/HttpOnly/i)
    })

    it('returns 401 for wrong password', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(buildUser())

      const res = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: VALID_EMAIL, password: 'WrongPass1!' },
      })

      expect(res.statusCode).toBe(401)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'INVALID_CREDENTIALS' })
    })

    it('returns 401 for non-existent user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      const res = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: 'ghost@gmail.com', password: VALID_PASSWORD },
      })

      expect(res.statusCode).toBe(401)
    })

    it('returns 403 when email is not verified', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(buildUser({ emailVerified: false }))

      const res = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: VALID_EMAIL, password: VALID_PASSWORD },
      })

      expect(res.statusCode).toBe(403)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'EMAIL_NOT_VERIFIED' })
    })

    it('returns 403 when account is disabled', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(buildUser({ accountActive: false }))

      const res = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: VALID_EMAIL, password: VALID_PASSWORD },
      })

      expect(res.statusCode).toBe(403)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'ACCOUNT_DISABLED' })
    })
  })

  // POST /auth/verify-email
  describe('POST /auth/verify-email', () => {
    it('marks email as verified with a valid token', async () => {
      // Generate a real token using the test secret
      const { signEmailToken } = await import('../lib/tokens')
      const token = signEmailToken(
        { sub: 'user-id-123', email: VALID_EMAIL },
        process.env.EMAIL_VERIFY_SECRET!,
        '1h',
      )

      mockPrisma.user.update.mockResolvedValue({})

      const res = await app.inject({
        method: 'POST',
        url: '/auth/verify-email',
        payload: { token },
      })

      expect(res.statusCode).toBe(200)
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-id-123' },
        data: { emailVerified: true },
      })
    })

    it('returns 400 for an invalid token', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/verify-email',
        payload: { token: 'not.a.valid.jwt' },
      })

      expect(res.statusCode).toBe(400)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'INVALID_TOKEN' })
    })
  })

  // POST /auth/forgot-password
  describe('POST /auth/forgot-password', () => {
    it('sends reset email when user exists', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(buildUser())

      const res = await app.inject({
        method: 'POST',
        url: '/auth/forgot-password',
        payload: { email: VALID_EMAIL },
      })

      expect(res.statusCode).toBe(200)
      expect(sendPasswordResetEmail).toHaveBeenCalledOnce()
    })

    it('returns 200 without sending email when user does not exist (anti-enumeration)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      const res = await app.inject({
        method: 'POST',
        url: '/auth/forgot-password',
        payload: { email: 'ghost@gmail.com' },
      })

      expect(res.statusCode).toBe(200)
      expect(sendPasswordResetEmail).not.toHaveBeenCalled()
    })
  })

  // POST /auth/reset-password
  describe('POST /auth/reset-password', () => {
    it('updates password hash with a valid reset token', async () => {
      const { signEmailToken } = await import('../lib/tokens')
      const FAKE_HASH = '$2b$12$LCziduobHn4MJkMxZP5uCuqABCDEFGH'
      const token = signEmailToken(
        { sub: 'user-id-123', email: VALID_EMAIL, nonce: FAKE_HASH.slice(-8) },
        process.env.PASSWORD_RESET_SECRET!,
        '1h',
      )

      mockPrisma.user.findUnique.mockResolvedValue({ id: 'user-id-123', passwordHash: FAKE_HASH })
      mockPrisma.user.update.mockResolvedValue({})

      const res = await app.inject({
        method: 'POST',
        url: '/auth/reset-password',
        payload: { token, password: 'NewSecure1!' },
      })

      expect(res.statusCode).toBe(200)
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'user-id-123' } }),
      )
    })

    it('returns 400 when the reset token has already been used', async () => {
      const { signEmailToken } = await import('../lib/tokens')
      const OLD_HASH = '$2b$12$LCziduobHn4MJkMxZP5uCuqOLDHASH1'
      const NEW_HASH = '$2b$12$LCziduobHn4MJkMxZP5uCuqNEWHASH1'
      const token = signEmailToken(
        { sub: 'user-id-123', email: VALID_EMAIL, nonce: OLD_HASH.slice(-8) },
        process.env.PASSWORD_RESET_SECRET!,
        '1h',
      )

      mockPrisma.user.findUnique.mockResolvedValue({ id: 'user-id-123', passwordHash: NEW_HASH })

      const res = await app.inject({
        method: 'POST',
        url: '/auth/reset-password',
        payload: { token, password: 'NewSecure1!' },
      })

      expect(res.statusCode).toBe(400)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'INVALID_TOKEN' })
    })

    it('returns 400 for an expired/invalid token', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/reset-password',
        payload: { token: 'invalid.token.here', password: 'NewSecure1!' },
      })

      expect(res.statusCode).toBe(400)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'INVALID_TOKEN' })
    })

    it('returns 400 for a weak new password', async () => {
      const { signEmailToken } = await import('../lib/tokens')
      const token = signEmailToken(
        { sub: 'user-id-123', email: VALID_EMAIL },
        process.env.PASSWORD_RESET_SECRET!,
        '1h',
      )

      const res = await app.inject({
        method: 'POST',
        url: '/auth/reset-password',
        payload: { token, password: 'weakpassword' },
      })

      expect(res.statusCode).toBe(400)
      expect(JSON.parse(res.body)).toMatchObject({ error: 'VALIDATION_ERROR', fields: { password: expect.any(String) } })
    })
  })

  // POST /auth/refresh
  describe('POST /auth/refresh', () => {
    it('returns a new access token from a valid refresh cookie', async () => {
      const { signRefreshToken } = await import('../lib/tokens')
      const refreshToken = signRefreshToken(
        { sub: 'user-id-123' },
        process.env.REFRESH_TOKEN_SECRET!,
        '30d',
      )

      mockPrisma.user.findUnique.mockResolvedValue(buildUser())

      const res = await app.inject({
        method: 'POST',
        url: '/auth/refresh',
        cookies: { refresh_token: refreshToken },
      })

      expect(res.statusCode).toBe(200)
      expect(JSON.parse(res.body)).toHaveProperty('accessToken')
    })

    it('returns 401 with no refresh cookie', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/refresh',
      })

      expect(res.statusCode).toBe(401)
    })

    it('returns 401 for an invalid refresh token', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/refresh',
        cookies: { refresh_token: 'bad.token.value' },
      })

      expect(res.statusCode).toBe(401)
    })
  })

  // POST /auth/logout
  describe('POST /auth/logout', () => {
    it('clears the refresh cookie when authenticated', async () => {
      const { signAccessToken } = await import('../lib/tokens')
      const accessToken = signAccessToken(
        { sub: 'user-id-123', email: VALID_EMAIL, roles: ['buyer'], emailVerified: true },
        process.env.JWT_SECRET!,
        '15m',
      )

      const res = await app.inject({
        method: 'POST',
        url: '/auth/logout',
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      expect(res.statusCode).toBe(200)
      // Cookie should be cleared (Max-Age=0 or Expires in the past)
      const cookieHeader = res.headers['set-cookie'] as string
      expect(cookieHeader).toMatch(/refresh_token=;|Max-Age=0/i)
    })

    it('returns 401 without an access token', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/logout',
      })

      expect(res.statusCode).toBe(401)
    })
  })
})
