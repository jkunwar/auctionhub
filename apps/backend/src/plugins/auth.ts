import fp from 'fastify-plugin'
import { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { verifyAccessToken, AccessTokenPayload } from '../lib/tokens'

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
  interface FastifyRequest {
    user: AccessTokenPayload
  }
}

const authPlugin: FastifyPluginAsync = fp(async (fastify) => {
  fastify.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    const authHeader = request.headers.authorization

    if (!authHeader?.startsWith('Bearer ')) {
      return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Missing or invalid Authorization header' })
    }

    const token = authHeader.slice(7)

    try {
      request.user = verifyAccessToken(token, fastify.config.JWT_SECRET)
    } catch {
      fastify.log.warn({ requestId: request.id, ip: request.ip, url: request.url }, 'Invalid or expired access token')
      return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Invalid or expired access token', requestId: request.id })
    }
  })
})

export default authPlugin
