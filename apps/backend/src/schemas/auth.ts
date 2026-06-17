import { z } from 'zod'
import { validatePasswordStrength } from '../lib/password'

const req = (msg = 'This field is required') => ({ error: msg })

const emailField = () =>
  z.string(req()).email('Must be a valid email address').transform(e => e.toLowerCase().trim())

const passwordField = () =>
  z.string(req())
    .min(8, 'Must be at least 8 characters')
    .max(128, 'Must be 128 characters or fewer')
    .refine(validatePasswordStrength, 'Must contain at least one number and one special character')

export const RegisterBodySchema = z.object({
  email: emailField(),
  password: passwordField(),
})

export const LoginBodySchema = z.object({
  email: emailField(),
  password: z.string(req()).max(128, 'Must be 128 characters or fewer'),
})

export const VerifyEmailBodySchema = z.object({
  token: z.string(req()),
})

export const ForgotPasswordBodySchema = z.object({
  email: emailField(),
})

export const ResetPasswordBodySchema = z.object({
  token: z.string(req()),
  password: passwordField(),
})

export const LoginResponseSchema = z.object({
  accessToken: z.string(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    emailVerified: z.boolean(),
    roles: z.array(z.string()),
  }),
})

export const AccessTokenResponseSchema = z.object({
  accessToken: z.string(),
})

export type RegisterBody = z.infer<typeof RegisterBodySchema>
export type LoginBody = z.infer<typeof LoginBodySchema>
export type VerifyEmailBody = z.infer<typeof VerifyEmailBodySchema>
export type ForgotPasswordBody = z.infer<typeof ForgotPasswordBodySchema>
export type ResetPasswordBody = z.infer<typeof ResetPasswordBodySchema>
