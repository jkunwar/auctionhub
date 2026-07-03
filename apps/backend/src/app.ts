import Fastify, { type FastifyError } from 'fastify'
import { Prisma } from '@auctionhub/database'
import FastifyEnv from '@fastify/env'
import FastifySwagger from '@fastify/swagger'
import FastifySwaggerUi from '@fastify/swagger-ui'
import FastifyCookie from '@fastify/cookie'
import FastifyCors from '@fastify/cors'
import FastifyHelmet from '@fastify/helmet'
import FastifyRateLimit from '@fastify/rate-limit'
import {
  validatorCompiler,
  serializerCompiler,
  jsonSchemaTransform,
  hasZodFastifySchemaValidationErrors,
} from 'fastify-type-provider-zod'

import { configSchema } from './config'
import { AppError } from './lib/errors'
import prismaPlugin from './plugins/prisma'
import authPlugin from './plugins/auth'
import healthRoute from './routes/health'
import authRoutes from './routes/auth'

export async function buildApp() {
  const fastify = Fastify({
    logger: {
      transport: process.env.NODE_ENV !== 'production'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
    },
  })

  // Use Zod for request validation and response serialization
  fastify.setValidatorCompiler(validatorCompiler)
  fastify.setSerializerCompiler(serializerCompiler)

  // Config — must be first, all other plugins read from fastify.config
  await fastify.register(FastifyEnv, { schema: configSchema, dotenv: false })

  // Security headers
  await fastify.register(FastifyHelmet, {
    contentSecurityPolicy: process.env.NODE_ENV === 'production',
  })

  // CORS
  await fastify.register(FastifyCors, {
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })

  // Cookies
  await fastify.register(FastifyCookie)

  // Rate limiting
  await fastify.register(FastifyRateLimit, {
    max: 100,
    timeWindow: '1 minute',
  })

  // API docs — jsonSchemaTransform converts Zod schemas to OpenAPI JSON Schema
  await fastify.register(FastifySwagger, {
    openapi: {
      info: {
        title: 'AuctionHub Nepal API',
        description: 'Backend API for AuctionHub Nepal — operator-consignment auction platform.',
        version: '0.1.0',
      },
      servers: [{ url: 'http://localhost:3001', description: 'Development' }],
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
    transform: jsonSchemaTransform,
  })

  if (process.env.NODE_ENV !== 'production') {
    await fastify.register(FastifySwaggerUi, {
      routePrefix: '/docs',
      uiConfig: { docExpansion: 'list', deepLinking: true },
    })
  }

  // Centralised error handler
  fastify.setErrorHandler((error: FastifyError, request, reply) => {
    const requestId = request.id

    if (error instanceof AppError) {
      if (error.statusCode === 401 || error.statusCode === 403) {
        fastify.log.warn({ requestId, ip: request.ip, url: request.url, code: error.code }, 'Auth failure')
      }
      const body: Record<string, unknown> = { error: error.code, message: error.message, requestId }
      if (error.fields) body.fields = error.fields
      return reply.status(error.statusCode).send(body)
    }

    // Zod schema validation failures — extract per-field messages
    if (hasZodFastifySchemaValidationErrors(error)) {
      const fields: Record<string, string> = {}
      for (const issue of error.validation) {
        const field = issue.instancePath ? issue.instancePath.slice(1) : 'root'
        if (!fields[field]) fields[field] = issue.message ?? 'Invalid value'
      }
      return reply.status(400).send({ error: 'VALIDATION_ERROR', message: 'Validation failed', fields, requestId })
    }

    // Prisma known errors
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        return reply.status(409).send({ error: 'CONFLICT', message: 'A record with this value already exists', requestId })
      }
      if (error.code === 'P2025') {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'Record not found', requestId })
      }
      fastify.log.error({ requestId, error })
      return reply.status(400).send({ error: 'DATABASE_ERROR', message: 'Invalid database operation', requestId })
    }

    // Prisma connection / initialisation failures
    if (error instanceof Prisma.PrismaClientInitializationError) {
      fastify.log.error({ requestId, error })
      return reply.status(503).send({ error: 'SERVICE_UNAVAILABLE', message: 'Database connection failed', requestId })
    }

    // Fastify built-in errors (rate-limit 429, etc.) — preserve their status code
    if (error.statusCode) {
      return reply.status(error.statusCode).send({ error: error.name, message: error.message, requestId })
    }

    fastify.log.error({ requestId, error })
    return reply.status(500).send({ error: 'INTERNAL_ERROR', message: 'An unexpected error occurred', requestId })
  })

  // Data plugins
  await fastify.register(prismaPlugin)

  // Auth decorator (fastify.authenticate)
  await fastify.register(authPlugin)

  // Routes
  await fastify.register(healthRoute)
  await fastify.register(authRoutes, { prefix: '/auth' })

  return fastify
}
