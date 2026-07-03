'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { resetPasswordSchema, type ResetPasswordForm } from '@/schemas/auth'
import { api } from '@/lib/api'
import { ApiError } from '@/lib/errors'
import { FormField, Input } from '@/components/ui'

export function ResetPasswordForm() {
  const searchParams = useSearchParams()
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordForm>({ resolver: zodResolver(resetPasswordSchema) })

  const token = searchParams.get('token')

  async function onSubmit(data: ResetPasswordForm) {
    if (!token) {
      setError('root', { message: 'Reset link is missing or invalid. Please request a new one.' })
      return
    }

    try {
      await api.post('auth/reset-password', { token, password: data.password })
      setSuccess(true)
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        Object.entries(err.fields).forEach(([field, message]) =>
          setError(field as keyof ResetPasswordForm, { message }),
        )
      } else {
        setError('root', {
          message: err instanceof ApiError ? err.message : 'An unexpected error occurred',
        })
      }
    }
  }

  if (!token) {
    return (
      <>
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-1">
            <span className="text-red-600 font-bold text-xl">Auction</span>
            <span className="font-bold text-xl text-gray-900">Hub</span>
          </Link>
        </div>
        <div className="card text-center">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Invalid reset link</h2>
          <p className="text-gray-600 text-sm mb-6">
            This link is missing a reset token. Please request a new one.
          </p>
          <Link href="/forgot-password" className="btn-primary inline-block">
            Request new link
          </Link>
        </div>
      </>
    )
  }

  if (success) {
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
          <h2 className="text-xl font-bold text-gray-900 mb-2">Password updated</h2>
          <p className="text-gray-600 text-sm mb-6">
            Your password has been reset. You can now sign in with your new password.
          </p>
          <Link href="/login" className="btn-primary inline-block">
            Sign in
          </Link>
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
        <h1 className="text-2xl font-bold text-gray-900 mt-3">Set a new password</h1>
      </div>

      <div className="card">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errors.root && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
              {errors.root.message}
            </div>
          )}

          <FormField label="New password" error={errors.password?.message}>
            <Input type="password" autoComplete="new-password" placeholder="••••••••" {...register('password')} />
          </FormField>

          <FormField label="Confirm new password" error={errors.confirmPassword?.message}>
            <Input type="password" autoComplete="new-password" placeholder="••••••••" {...register('confirmPassword')} />
          </FormField>

          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className="btn-primary w-full">
            {isSubmitting ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </div>
    </>
  )
}
