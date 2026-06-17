import { FastifyReply } from 'fastify'
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import disposableDomains from 'disposable-email-domains'
import { hashPassword, verifyPassword } from '../lib/password'
import { ValidationError, BadRequestError, UnauthorizedError, ForbiddenError } from '../lib/errors'
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  signEmailToken,
  verifyEmailToken,
} from '../lib/tokens'
import { sendVerificationEmail, sendPasswordResetEmail } from '../services/email'
import {
  RegisterBodySchema,
  LoginBodySchema,
  VerifyEmailBodySchema,
  ForgotPasswordBodySchema,
  ResetPasswordBodySchema,
  LoginResponseSchema,
  AccessTokenResponseSchema,
} from '../schemas/auth'
import {
  SuccessMessageSchema,
  ErrorResponseSchema,
  ValidationErrorResponseSchema,
} from '../schemas/common'

const disposableSet = new Set(disposableDomains)

const REFRESH_COOKIE = 'refresh_token'

function setRefreshCookie(reply: FastifyReply, token: string, expiresIn: string) {
  const units: Record<string, number> = { d: 86400, h: 3600, m: 60, s: 1 }
  const match = expiresIn.match(/^(\d+)([dhms])$/)
  const maxAge = match ? parseInt(match[1]) * (units[match[2]] ?? 1) : 30 * 86400

  reply.setCookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/auth/refresh',
    maxAge,
  })
}

const authRoutes: FastifyPluginAsyncZod = async (fastify) => {
  // Pre-computed once at startup — ensures bcrypt always runs for the full cost
  // even when the email doesn't exist, preventing user-enumeration via timing.
  const DUMMY_HASH = await hashPassword('__timing_sentinel__')

  // POST /auth/register
  fastify.post('/register', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: {
      tags: ['Auth'],
      summary: 'Register a new buyer account',
      body: RegisterBodySchema,
      response: {
        201: SuccessMessageSchema,
        400: ValidationErrorResponseSchema,
        422: ValidationErrorResponseSchema,
      },
    },
  }, async (request, reply) => {
    const { email, password } = request.body

    const domain = email.split('@')[1]?.toLowerCase()
    if (!domain || disposableSet.has(domain)) {
      throw new ValidationError({ email: 'Disposable email addresses are not allowed' })
    }

    const existing = await fastify.prisma.user.findUnique({ where: { email } })
    if (existing) {
      throw new ValidationError({ email: 'An account with this email already exists' })
    }

    const passwordHash = await hashPassword(password)

    const buyerRole = await fastify.prisma.role.findUnique({ where: { name: 'buyer' } })
    if (!buyerRole) throw new Error('Role not found')

    const user = await fastify.prisma.user.create({
      data: {
        email,
        passwordHash,
        roles: { create: { roleId: buyerRole.id } },
      },
    })

    const token = signEmailToken(
      { sub: user.id, email: user.email },
      fastify.config.EMAIL_VERIFY_SECRET,
      fastify.config.EMAIL_VERIFY_EXPIRES_IN,
    )

    await sendVerificationEmail({
      to: user.email,
      verifyUrl: `${fastify.config.FRONTEND_URL}/verify-email?token=${token}`,
      apiKey: fastify.config.RESEND_API_KEY,
      from: fastify.config.FROM_EMAIL,
    })

    return reply.status(201).send({ message: 'Account created. Check your email to verify your account.' })
  })

  // POST /auth/verify-email
  fastify.post('/verify-email', {
    schema: {
      tags: ['Auth'],
      summary: 'Verify email address using token from email link',
      body: VerifyEmailBodySchema,
      response: {
        200: SuccessMessageSchema,
        400: ValidationErrorResponseSchema,
      },
    },
  }, async (request, reply) => {
    const { token } = request.body

    let payload
    try {
      payload = verifyEmailToken(token, fastify.config.EMAIL_VERIFY_SECRET)
    } catch {
      throw new BadRequestError('INVALID_TOKEN', 'Verification token is invalid or has expired')
    }

    await fastify.prisma.user.update({
      where: { id: payload.sub },
      data: { emailVerified: true },
    })

    return reply.send({ message: 'Email verified successfully. You can now log in.' })
  })

  // POST /auth/login
  fastify.post('/login', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: {
      tags: ['Auth'],
      summary: 'Log in and receive an access token',
      body: LoginBodySchema,
      response: {
        200: LoginResponseSchema,
        400: ValidationErrorResponseSchema,
        401: ErrorResponseSchema,
        403: ErrorResponseSchema,
      },
    },
  }, async (request, reply) => {
    const { email, password } = request.body

    const user = await fastify.prisma.user.findUnique({
      where: { email },
      include: { roles: { include: { role: true } } },
    })

    const passwordHash = user?.passwordHash ?? DUMMY_HASH
    const valid = await verifyPassword(password, passwordHash)

    if (!user || !valid) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password')
    }
    if (!user.emailVerified) {
      throw new ForbiddenError('EMAIL_NOT_VERIFIED', 'Please verify your email before logging in')
    }
    if (!user.accountActive) {
      throw new ForbiddenError('ACCOUNT_DISABLED', 'Your account has been deactivated')
    }

    const roles = user.roles.map((ur) => ur.role.name)

    const accessToken = signAccessToken(
      { sub: user.id, email: user.email, roles, emailVerified: user.emailVerified },
      fastify.config.JWT_SECRET,
      fastify.config.ACCESS_TOKEN_EXPIRES_IN,
    )

    const refreshToken = signRefreshToken(
      { sub: user.id },
      fastify.config.REFRESH_TOKEN_SECRET,
      fastify.config.REFRESH_TOKEN_EXPIRES_IN,
    )

    setRefreshCookie(reply, refreshToken, fastify.config.REFRESH_TOKEN_EXPIRES_IN)

    return reply.send({
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
        roles
      },
    })
  })

  // POST /auth/refresh
  fastify.post('/refresh', {
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    schema: {
      tags: ['Auth'],
      summary: 'Exchange refresh token cookie for a new access token',
      response: {
        200: AccessTokenResponseSchema,
        401: ErrorResponseSchema,
      },
    },
  }, async (request, reply) => {
    const token = (request.cookies as Record<string, string>)[REFRESH_COOKIE]

    if (!token) {
      throw new UnauthorizedError('UNAUTHORIZED', 'No refresh token')
    }

    let payload
    try {
      payload = verifyRefreshToken(token, fastify.config.REFRESH_TOKEN_SECRET)
    } catch {
      throw new UnauthorizedError('UNAUTHORIZED', 'Invalid or expired refresh token')
    }

    const user = await fastify.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { roles: { include: { role: true } } },
    })

    if (!user || !user.accountActive) {
      throw new UnauthorizedError('UNAUTHORIZED', 'User not found or account disabled')
    }

    const roles = user.roles.map((ur) => ur.role.name)

    const accessToken = signAccessToken(
      { sub: user.id, email: user.email, roles, emailVerified: user.emailVerified },
      fastify.config.JWT_SECRET,
      fastify.config.ACCESS_TOKEN_EXPIRES_IN,
    )

    return reply.send({ accessToken })
  })

  // POST /auth/logout
  fastify.post('/logout', {
    preHandler: [fastify.authenticate],
    schema: {
      tags: ['Auth'],
      summary: 'Log out — clears the refresh token cookie',
      security: [{ bearerAuth: [] }],
      response: {
        200: SuccessMessageSchema,
        401: ErrorResponseSchema,
      },
    },
  }, async (_request, reply) => {
    reply.clearCookie(REFRESH_COOKIE, { path: '/auth/refresh' })
    return reply.send({ message: 'Logged out successfully' })
  })

  // POST /auth/forgot-password
  fastify.post('/forgot-password', {
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    schema: {
      tags: ['Auth'],
      summary: 'Request a password reset email',
      body: ForgotPasswordBodySchema,
      response: {
        200: SuccessMessageSchema,
        400: ValidationErrorResponseSchema,
      },
    },
  }, async (request, reply) => {
    const { email } = request.body

    // Always 200 — never reveal whether the email exists
    const user = await fastify.prisma.user.findUnique({ where: { email } })

    if (user && user.accountActive) {
      const token = signEmailToken(
        { sub: user.id, email: user.email, nonce: user.passwordHash.slice(-8) },
        fastify.config.PASSWORD_RESET_SECRET,
        fastify.config.PASSWORD_RESET_EXPIRES_IN,
      )

      await sendPasswordResetEmail({
        to: user.email,
        resetUrl: `${fastify.config.FRONTEND_URL}/reset-password?token=${token}`,
        apiKey: fastify.config.RESEND_API_KEY,
        from: fastify.config.FROM_EMAIL,
      })
    }

    return reply.send({
      message: 'If an account with that email exists, a reset link has been sent.'
    })
  })

  // POST /auth/reset-password
  fastify.post('/reset-password', {
    schema: {
      tags: ['Auth'],
      summary: 'Reset password using token from reset email',
      body: ResetPasswordBodySchema,
      response: {
        200: SuccessMessageSchema,
        400: ValidationErrorResponseSchema,
      },
    },
  }, async (request, reply) => {
    const { token, password } = request.body

    let payload
    try {
      payload = verifyEmailToken(token, fastify.config.PASSWORD_RESET_SECRET)
    } catch {
      throw new BadRequestError('INVALID_TOKEN', 'Reset token is invalid or has expired')
    }

    const user = await fastify.prisma.user.findUnique({ where: { id: payload.sub } })
    if (!user || user.passwordHash.slice(-8) !== payload.nonce) {
      throw new BadRequestError('INVALID_TOKEN', 'Reset token has already been used or is invalid')
    }

    await fastify.prisma.user.update({
      where: { id: payload.sub },
      data: { passwordHash: await hashPassword(password) },
    })

    return reply.send({
      message: 'Password reset successfully. You can now log in.'
    })
  })
}

export default authRoutes
