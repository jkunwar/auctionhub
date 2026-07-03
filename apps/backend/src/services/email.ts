import { Resend } from 'resend'

let client: Resend | null = null

function getClient(apiKey: string): Resend {
  if (!client) client = new Resend(apiKey)
  return client
}

interface SendOptions {
  to: string
  subject: string
  html: string
  apiKey: string
  from: string
}

async function send({ to, subject, html, apiKey, from }: SendOptions) {
  const resend = getClient(apiKey)
  const { error } = await resend.emails.send({ from, to, subject, html })
  if (error) throw new Error(`Email send failed: ${error.message}`)
}

// Templates
export async function sendVerificationEmail(opts: {
  to: string
  verifyUrl: string
  apiKey: string
  from: string
}) {
  const devOverride = process.env.NODE_ENV === 'development' ? process.env.RESEND_DEVELOPER_EMAIL : undefined
  const sendTo = devOverride ?? opts.to
  await send({
    to: sendTo,
    subject: 'Verify your AuctionHub Nepal account',
    apiKey: opts.apiKey,
    from: opts.from,
    html: `
      <p>Welcome to AuctionHub Nepal!</p>
      <p>Click the link below to verify your email address. The link expires in 24 hours.</p>
      <p><a href="${opts.verifyUrl}">${opts.verifyUrl}</a></p>
      <p>If you did not create an account, you can safely ignore this email.</p>
    `,
  })
}

export async function sendPasswordResetEmail(opts: {
  to: string
  resetUrl: string
  apiKey: string
  from: string
}) {
  const devOverride = process.env.NODE_ENV === 'development' ? process.env.RESEND_DEVELOPER_EMAIL : undefined
  const sendTo = devOverride ?? opts.to
  await send({
    to: sendTo,
    subject: 'Reset your AuctionHub Nepal password',
    apiKey: opts.apiKey,
    from: opts.from,
    html: `
      <p>You requested a password reset for your AuctionHub Nepal account.</p>
      <p>Click the link below to set a new password. The link expires in 1 hour.</p>
      <p><a href="${opts.resetUrl}">${opts.resetUrl}</a></p>
      <p>If you did not request a password reset, you can safely ignore this email.</p>
    `,
  })
}
