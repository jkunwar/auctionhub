'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { loginSchema, type LoginForm } from '@/schemas/auth'
import { api } from '@/lib/api'
import { ApiError } from '@/lib/errors'
import { useAuthStore } from '@/store/auth'
import type { AuthUser } from '@/store/auth'
import { FormField, Input } from '@/components/ui'

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const setAuth = useAuthStore((s) => s.setAuth)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(data: LoginForm) {
    try {
      const res = await api.post<{ accessToken: string; user: AuthUser }>('auth/login', data)
      setAuth(res.accessToken, res.user)
      router.push(searchParams.get('redirect') ?? '/')
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        Object.entries(err.fields).forEach(([field, message]) =>
          setError(field as keyof LoginForm, { message }),
        )
      } else {
        setError('root', {
          message: err instanceof ApiError ? err.message : 'An unexpected error occurred',
        })
      }
    }
  }

  return (
    <>
      <div className="text-center mb-8">
        <Link href="/" className="inline-flex items-center gap-1">
          <span className="text-red-600 font-bold text-xl">Auction</span>
          <span className="font-bold text-xl text-gray-900">Hub</span>
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-3">Sign in to your account</h1>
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
            <Input type="password" autoComplete="current-password" placeholder="••••••••" {...register('password')} />
          </FormField>

          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-sm text-red-600 hover:text-red-700">
              Forgot password?
            </Link>
          </div>

          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className="btn-primary w-full">
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="text-red-600 hover:text-red-700 font-medium">
            Register
          </Link>
        </p>
      </div>
    </>
  )
}
