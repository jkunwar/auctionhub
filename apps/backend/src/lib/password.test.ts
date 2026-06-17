import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword, validatePasswordStrength } from './password'

describe('password', () => {
  describe('hashPassword', () => {
    it('returns a bcrypt hash string', async () => {
      const hash = await hashPassword('SomePass1!')
      expect(hash).toMatch(/^\$2[aby]\$/)
    })

    it('produces a different hash for the same input each time (random salt)', async () => {
      const h1 = await hashPassword('SomePass1!')
      const h2 = await hashPassword('SomePass1!')
      expect(h1).not.toBe(h2)
    })
  })

  describe('verifyPassword', () => {
    it('returns true when the plain-text matches the hash', async () => {
      const hash = await hashPassword('CorrectPass1!')
      expect(await verifyPassword('CorrectPass1!', hash)).toBe(true)
    })

    it('returns false when the plain-text does not match', async () => {
      const hash = await hashPassword('CorrectPass1!')
      expect(await verifyPassword('WrongPass1!', hash)).toBe(false)
    })

    it('returns false for an empty password against a real hash', async () => {
      const hash = await hashPassword('SomePass1!')
      expect(await verifyPassword('', hash)).toBe(false)
    })
  })

  describe('validatePasswordStrength', () => {
    it('accepts a password that meets all requirements', () => {
      expect(validatePasswordStrength('Password1!')).toBe(true)
    })

    it('accepts passwords with varied special characters', () => {
      // All 8+ chars, contain a digit, and each tests a different special character
      const specials = ['Passw1@x', 'Passw1#x', 'Passw1$x', 'Passw1%x', 'Passw1^x', 'Passw1&x', 'Passw1*x', 'Passw1(x', 'Passw1.x']
      for (const p of specials) {
        expect(validatePasswordStrength(p), `failed for: ${p}`).toBe(true)
      }
    })

    it('rejects a password with no digit', () => {
      expect(validatePasswordStrength('Password!')).toBe(false)
    })

    it('rejects a password with no special character', () => {
      expect(validatePasswordStrength('Password1')).toBe(false)
    })

    it('rejects a password shorter than 8 characters', () => {
      expect(validatePasswordStrength('P1!')).toBe(false)
    })

    it('rejects an empty string', () => {
      expect(validatePasswordStrength('')).toBe(false)
    })

    it('accepts a password that is exactly 8 characters with all requirements', () => {
      expect(validatePasswordStrength('Pass1!ab')).toBe(true)
    })

    it('accepts passwords with digits only at the end', () => {
      expect(validatePasswordStrength('Password!1')).toBe(true)
    })

    it('accepts passwords with digits only at the start', () => {
      expect(validatePasswordStrength('1Password!')).toBe(true)
    })
  })
})
