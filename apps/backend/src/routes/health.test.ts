import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest'
import type { FastifyInstance } from 'fastify'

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

const mockPrisma = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  role: { findUnique: vi.fn() },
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

import { buildApp } from '../app'

describe('GET /health', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildApp()
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 200 with status ok when database is reachable', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }])

    const res = await app.inject({ method: 'GET', url: '/health' })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.status).toBe('ok')
    expect(body.database).toBe('connected')
    expect(body.environment).toBe('test')
    expect(body.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('returns 503 with status error when database query throws', async () => {
    mockPrisma.$queryRaw.mockRejectedValue(new Error('Connection refused'))

    const res = await app.inject({ method: 'GET', url: '/health' })

    expect(res.statusCode).toBe(503)
    const body = JSON.parse(res.body)
    expect(body.status).toBe('error')
    expect(body.database).toBe('disconnected')
    expect(body.environment).toBe('test')
  })
})
