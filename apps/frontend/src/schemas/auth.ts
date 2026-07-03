import { z } from 'zod'

const SPECIAL_CHAR = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/

export const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Must be a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
})

export const registerSchema = z
  .object({
    email: z.string().min(1, 'Email is required').email('Must be a valid email address'),
    password: z
      .string()
      .min(8, 'Must be at least 8 characters')
      .max(128, 'Must be 128 characters or fewer')
      .regex(/[0-9]/, 'Must contain at least one number')
      .regex(SPECIAL_CHAR, 'Must contain at least one special character'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export const forgotPasswordSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Must be a valid email address'),
})

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Must be at least 8 characters')
      .max(128, 'Must be 128 characters or fewer')
      .regex(/[0-9]/, 'Must contain at least one number')
      .regex(SPECIAL_CHAR, 'Must contain at least one special character'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export type LoginForm = z.infer<typeof loginSchema>
export type RegisterForm = z.infer<typeof registerSchema>
export type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordForm = z.infer<typeof resetPasswordSchema>
