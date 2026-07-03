'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { forgotPasswordSchema, type ForgotPasswordForm } from '@/schemas/auth'
import { api } from '@/lib/api'
import { FormField, Input } from '@/components/ui'

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordForm>({ resolver: zodResolver(forgotPasswordSchema) })

  async function onSubmit(data: ForgotPasswordForm) {
    // Always show success to avoid email enumeration
    try {
      await api.post('auth/forgot-password', data)
    } catch {
      // intentionally swallowed
    }
    setSubmitted(true)
  }

  if (submitted) {
    return (
      <>
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-1">
            <span className="text-red-600 font-bold text-xl">Auction</span>
            <span className="font-bold text-xl text-gray-900">Hub</span>
          </Link>
        </div>
        <div className="card text-center">
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Check your inbox</h2>
          <p className="text-gray-600 text-sm">
            If an account exists for that email, we&apos;ve sent a password reset link. Check your
            spam folder if you don&apos;t see it.
          </p>
          <p className="mt-4 text-sm text-gray-500">
            <Link href="/login" className="text-red-600 hover:text-red-700 font-medium">
              Back to sign in
            </Link>
          </p>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="text-center mb-8">
        <Link href="/" className="inline-flex items-center gap-1">
          <span className="text-red-600 font-bold text-xl">Auction</span>
          <span className="font-bold text-xl text-gray-900">Hub</span>
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-3">Forgot your password?</h1>
        <p className="text-gray-500 text-sm mt-1">
          Enter your email and we&apos;ll send you a reset link.
        </p>
      </div>

      <div className="card">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Email address" error={errors.email?.message}>
            <Input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} />
          </FormField>

          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className="btn-primary w-full">
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          Remember your password?{' '}
          <Link href="/login" className="text-red-600 hover:text-red-700 font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </>
  )
}
