import { z } from 'zod'

export const ErrorResponseSchema = z.object({
  error: z.string(),
  message: z.string(),
})

export const ValidationErrorResponseSchema = z.object({
  error: z.string(),
  message: z.string(),
  fields: z.record(z.string(), z.string()).optional(),
})

export const SuccessMessageSchema = z.object({
  message: z.string(),
})
