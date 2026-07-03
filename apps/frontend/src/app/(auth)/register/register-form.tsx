'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { registerSchema, type RegisterForm } from '@/schemas/auth'
import { api } from '@/lib/api'
import { ApiError } from '@/lib/errors'
import { FormField, Input } from '@/components/ui'

export function RegisterForm() {
  const [submitted, setSubmitted] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) })

  async function onSubmit(data: RegisterForm) {
    try {
      await api.post('auth/register', { email: data.email, password: data.password })
      setRegisteredEmail(data.email)
      setSubmitted(true)
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        Object.entries(err.fields).forEach(([field, message]) =>
          setError(field as keyof RegisterForm, { message }),
        )
      } else {
        setError('root', {
          message: err instanceof ApiError ? err.message : 'An unexpected error occurred',
        })
      }
    }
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
          <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Check your email</h2>
          <p className="text-gray-600 text-sm">
            We sent a verification link to{' '}
            <span className="font-medium text-gray-900">{registeredEmail}</span>.
            Click the link in the email to activate your account.
          </p>
          <p className="mt-4 text-sm text-gray-500">
            Already verified?{' '}
            <Link href="/login" className="text-red-600 hover:text-red-700 font-medium">
              Sign in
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
        <h1 className="text-2xl font-bold text-gray-900 mt-3">Create your account</h1>
      </div>

      <div className="card">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errors.root && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
              {errors.root.message}
            </div>
          )}

          <FormField label="Email address" error={errors.email?.message}>
            <Input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} />
          </FormField>

          <FormField label="Password" error={errors.password?.message}>
            <Input type="password" autoComplete="new-password" placeholder="••••••••" {...register('password')} />
          </FormField>

          <FormField label="Confirm password" error={errors.confirmPassword?.message}>
            <Input type="password" autoComplete="new-password" placeholder="••••••••" {...register('confirmPassword')} />
          </FormField>

          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className="btn-primary w-full">
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          Already have an account?{' '}
          <Link href="/login" className="text-red-600 hover:text-red-700 font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </>
  )
}
