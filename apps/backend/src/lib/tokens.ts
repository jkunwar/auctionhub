import jwt from 'jsonwebtoken'

export interface AccessTokenPayload {
  sub: string   // user id
  email: string
  roles: string[]
  emailVerified: boolean
}

export interface RefreshTokenPayload {
  sub: string   // user id
  // jti could be added later for refresh token rotation / revocation
}

export interface EmailTokenPayload {
  sub: string   // user id
  email: string
  nonce?: string  // last 8 chars of passwordHash — invalidates reset token after password change
}

// Access token
export function signAccessToken(
  payload: AccessTokenPayload,
  secret: string,
  expiresIn: string,
): string {
  return jwt.sign(payload, secret, { expiresIn } as jwt.SignOptions)
}

export function verifyAccessToken(token: string, secret: string): AccessTokenPayload {
  return jwt.verify(token, secret) as AccessTokenPayload
}

// Refresh token
export function signRefreshToken(
  payload: RefreshTokenPayload,
  secret: string,
  expiresIn: string,
): string {
  return jwt.sign(payload, secret, { expiresIn } as jwt.SignOptions)
}

export function verifyRefreshToken(token: string, secret: string): RefreshTokenPayload {
  return jwt.verify(token, secret) as RefreshTokenPayload
}

// Email / password-reset tokens
// Same shape — signed with different secrets and expiries to prevent cross-use.
export function signEmailToken(
  payload: EmailTokenPayload,
  secret: string,
  expiresIn: string,
): string {
  return jwt.sign(payload, secret, { expiresIn } as jwt.SignOptions)
}

export function verifyEmailToken(token: string, secret: string): EmailTokenPayload {
  return jwt.verify(token, secret) as EmailTokenPayload
}
