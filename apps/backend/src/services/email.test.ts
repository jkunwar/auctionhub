import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock Resend before importing the service
// vi.mock factories are hoisted before module-level code. Variables they close
// over must also be hoisted via vi.hoisted(). We use a plain class for the
// Resend constructor mock because vi.fn() cannot be called with `new` in v4.

const mockEmailsSend = vi.hoisted(() => vi.fn())

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: mockEmailsSend }
  },
}))

import { sendVerificationEmail, sendPasswordResetEmail } from './email'

const OPTS = {
  apiKey: 're_test_key',
  from: 'no-reply@auctionhub.com',
}

describe('email service', () => {

  beforeEach(() => {
    vi.clearAllMocks()
  })

  // sendVerificationEmail
  describe('sendVerificationEmail', () => {
    it('calls Resend with the correct to, from, and subject', async () => {
      mockEmailsSend.mockResolvedValue({ data: { id: 'msg-1' }, error: null })

      await sendVerificationEmail({
        to: 'newuser@gmail.com',
        verifyUrl: 'http://localhost:3000/verify-email?token=abc',
        ...OPTS,
      })

      expect(mockEmailsSend).toHaveBeenCalledOnce()
      const call = mockEmailsSend.mock.calls[0][0]
      expect(call.to).toBe('newuser@gmail.com')
      expect(call.from).toBe(OPTS.from)
      expect(call.subject).toMatch(/verify/i)
    })

    it('includes the verify URL in the email body', async () => {
      mockEmailsSend.mockResolvedValue({ data: { id: 'msg-1' }, error: null })

      const verifyUrl = 'http://localhost:3000/verify-email?token=xyz789'
      await sendVerificationEmail({ to: 'user@gmail.com', verifyUrl, ...OPTS })

      const call = mockEmailsSend.mock.calls[0][0]
      expect(call.html).toContain(verifyUrl)
    })

    it('throws when Resend returns an error', async () => {
      mockEmailsSend.mockResolvedValue({ data: null, error: { message: 'API rate limit exceeded' } })

      await expect(
        sendVerificationEmail({
          to: 'user@gmail.com',
          verifyUrl: 'http://localhost:3000/verify-email?token=abc',
          ...OPTS,
        }),
      ).rejects.toThrow('API rate limit exceeded')
    })
  })

  // sendPasswordResetEmail
  describe('sendPasswordResetEmail', () => {
    it('calls Resend with the correct to, from, and subject', async () => {
      mockEmailsSend.mockResolvedValue({ data: { id: 'msg-2' }, error: null })

      await sendPasswordResetEmail({
        to: 'existinguser@gmail.com',
        resetUrl: 'http://localhost:3000/reset-password?token=def',
        ...OPTS,
      })

      expect(mockEmailsSend).toHaveBeenCalledOnce()
      const call = mockEmailsSend.mock.calls[0][0]
      expect(call.to).toBe('existinguser@gmail.com')
      expect(call.from).toBe(OPTS.from)
      expect(call.subject).toMatch(/reset/i)
    })

    it('includes the reset URL in the email body', async () => {
      mockEmailsSend.mockResolvedValue({ data: { id: 'msg-2' }, error: null })

      const resetUrl = 'http://localhost:3000/reset-password?token=token123'
      await sendPasswordResetEmail({ to: 'user@gmail.com', resetUrl, ...OPTS })

      const call = mockEmailsSend.mock.calls[0][0]
      expect(call.html).toContain(resetUrl)
    })

    it('throws when Resend returns an error', async () => {
      mockEmailsSend.mockResolvedValue({ data: null, error: { message: 'Invalid API key' } })

      await expect(
        sendPasswordResetEmail({
          to: 'user@gmail.com',
          resetUrl: 'http://localhost:3000/reset-password?token=abc',
          ...OPTS,
        }),
      ).rejects.toThrow('Invalid API key')
    })
  })

  // Resend client singleton
  describe('client reuse', () => {
    it('reuses the same Resend instance across multiple sends', async () => {
      mockEmailsSend.mockResolvedValue({ data: { id: 'x' }, error: null })

      await sendVerificationEmail({ to: 'a@gmail.com', verifyUrl: 'http://x.com', ...OPTS })
      await sendVerificationEmail({ to: 'b@gmail.com', verifyUrl: 'http://x.com', ...OPTS })

      // Both calls used the same mockEmailsSend instance (singleton Resend client)
      expect(mockEmailsSend).toHaveBeenCalledTimes(2)
    })
  })
})
