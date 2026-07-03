import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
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
import { AppError, ValidationError, BadRequestError, NotFoundError, UnauthorizedError, ForbiddenError } from './errors'

describe('AppError', () => {
  it('stores code, statusCode, and message', () => {
    const err = new AppError('SOME_CODE', 418, 'teapot')
    expect(err.code).toBe('SOME_CODE')
    expect(err.statusCode).toBe(418)
    expect(err.message).toBe('teapot')
    expect(err).toBeInstanceOf(Error)
  })

  it('stores optional fields', () => {
    const err = new AppError('VALIDATION_ERROR', 422, 'failed', { email: 'taken' })
    expect(err.fields).toEqual({ email: 'taken' })
  })
})

describe('error subclasses', () => {
  it('ValidationError is 422 VALIDATION_ERROR with fields', () => {
    const err = new ValidationError({ email: 'taken' })
    expect(err.statusCode).toBe(422)
    expect(err.code).toBe('VALIDATION_ERROR')
    expect(err.fields).toEqual({ email: 'taken' })
    expect(err).toBeInstanceOf(AppError)
  })

  it('BadRequestError is 400 with a custom code', () => {
    const err = new BadRequestError('INVALID_TOKEN', 'bad token')
    expect(err.statusCode).toBe(400)
    expect(err.code).toBe('INVALID_TOKEN')
    expect(err).toBeInstanceOf(AppError)
  })

  it('NotFoundError is 404 NOT_FOUND', () => {
    const err = new NotFoundError()
    expect(err.statusCode).toBe(404)
    expect(err.code).toBe('NOT_FOUND')
    expect(err).toBeInstanceOf(AppError)
  })

  it('UnauthorizedError is 401 with a custom code', () => {
    const err = new UnauthorizedError('INVALID_CREDENTIALS', 'bad creds')
    expect(err.statusCode).toBe(401)
    expect(err.code).toBe('INVALID_CREDENTIALS')
    expect(err).toBeInstanceOf(AppError)
  })

  it('ForbiddenError is 403 with a custom code', () => {
    const err = new ForbiddenError('EMAIL_NOT_VERIFIED', 'verify first')
    expect(err.statusCode).toBe(403)
    expect(err.code).toBe('EMAIL_NOT_VERIFIED')
    expect(err).toBeInstanceOf(AppError)
  })
})

describe('setErrorHandler', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildApp()

    // Route that throws AppError
    app.get('/test/app-error', async () => {
      throw new AppError('SOME_ERROR', 422, 'Something went wrong')
    })

    // Route that throws an unknown error
    app.get('/test/unknown-error', async () => {
      throw new Error('Totally unexpected')
    })

    await app.ready()
  })

  afterAll(() => app.close())

  it('formats AppError as { error, message, requestId } with the correct status code', async () => {
    const res = await app.inject({ method: 'GET', url: '/test/app-error' })
    expect(res.statusCode).toBe(422)
    expect(JSON.parse(res.body)).toMatchObject({ error: 'SOME_ERROR', message: 'Something went wrong', requestId: expect.any(String) })
  })

  it('returns 400 VALIDATION_ERROR with field-level errors for Fastify schema failures', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'not-an-email', password: 'x' },
    })
    expect(res.statusCode).toBe(400)
    const body = JSON.parse(res.body)
    expect(body.error).toBe('VALIDATION_ERROR')
    expect(body.fields).toMatchObject({
      email: expect.stringContaining('email'),
      password: expect.stringContaining('8'),
    })
  })

  it('returns required field errors when body fields are missing', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {},
    })
    expect(res.statusCode).toBe(400)
    const body = JSON.parse(res.body)
    expect(body.fields.email).toBe('This field is required')
    expect(body.fields.password).toBe('This field is required')
  })

  it('returns 500 INTERNAL_ERROR for unknown errors', async () => {
    const res = await app.inject({ method: 'GET', url: '/test/unknown-error' })
    expect(res.statusCode).toBe(500)
    expect(JSON.parse(res.body)).toMatchObject({ error: 'INTERNAL_ERROR', message: 'An unexpected error occurred', requestId: expect.any(String) })
  })
})
