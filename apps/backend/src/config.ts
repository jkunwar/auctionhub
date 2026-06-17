export const configSchema = {
  type: 'object',
  required: [
    'PORT',
    'DATABASE_URL',
    'REDIS_URL',
    'JWT_SECRET',
    'REFRESH_TOKEN_SECRET',
    'EMAIL_VERIFY_SECRET',
    'RESEND_API_KEY',
    'FROM_EMAIL',
    'FRONTEND_URL',
  ],
  properties: {
    PORT: { type: 'string', default: '3001' },
    NODE_ENV: { type: 'string', default: 'development' },
    DATABASE_URL: { type: 'string' },
    REDIS_URL: { type: 'string' },
    // Access token — short-lived, sent as Bearer in Authorization header
    JWT_SECRET: { type: 'string', minLength: 32 },
    ACCESS_TOKEN_EXPIRES_IN: { type: 'string', default: '15m' },
    // Refresh token — long-lived, stored in HttpOnly cookie
    REFRESH_TOKEN_SECRET: { type: 'string', minLength: 32 },
    REFRESH_TOKEN_EXPIRES_IN: { type: 'string', default: '30d' },
    // Email tokens
    EMAIL_VERIFY_SECRET: { type: 'string', minLength: 32 },
    PASSWORD_RESET_SECRET: { type: 'string', minLength: 32 },
    EMAIL_VERIFY_EXPIRES_IN: { type: 'string', default: '24h' },
    PASSWORD_RESET_EXPIRES_IN: { type: 'string', default: '1h' },
    // Email sending
    RESEND_API_KEY: { type: 'string' },
    FROM_EMAIL: { type: 'string' },
    RESEND_DEVELOPER_EMAIL: { type: 'string', default: 'no-reply@test.com' },
    // Frontend URL — used in email links
    FRONTEND_URL: { type: 'string', default: 'http://localhost:3000' },
  },
}

export interface AppConfig {
  PORT: string
  NODE_ENV: string
  DATABASE_URL: string
  REDIS_URL: string
  JWT_SECRET: string
  ACCESS_TOKEN_EXPIRES_IN: string
  REFRESH_TOKEN_SECRET: string
  REFRESH_TOKEN_EXPIRES_IN: string
  EMAIL_VERIFY_SECRET: string
  PASSWORD_RESET_SECRET: string
  EMAIL_VERIFY_EXPIRES_IN: string
  PASSWORD_RESET_EXPIRES_IN: string
  RESEND_API_KEY: string
  FROM_EMAIL: string
  FRONTEND_URL: string
  RESEND_DEVELOPER_EMAIL: string
}

declare module 'fastify' {
  interface FastifyInstance {
    config: AppConfig
  }
}
