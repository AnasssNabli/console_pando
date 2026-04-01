import crypto from 'crypto'

const CLIENT_IMPERSONATION_SECRET = process.env.CLIENT_IMPERSONATION_SECRET || 'default-client-secret-change-in-production'
const TOKEN_EXPIRY_SECONDS = 30

export interface ClientImpersonationPayload {
  clientId: string
  clientEmail: string
  clientName: string
  currentPlan: string
  adminId: string
  adminEmail: string
  adminName: string
  nonce: string
  exp: number
  iat: number
}

/**
 * Generate a signed client impersonation token for cross-domain auth
 */
export function generateClientImpersonationToken(
  payload: Omit<ClientImpersonationPayload, 'nonce' | 'exp' | 'iat'>
): string {
  const now = Math.floor(Date.now() / 1000)
  
  const fullPayload: ClientImpersonationPayload = {
    ...payload,
    nonce: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_EXPIRY_SECONDS,
  }

  const payloadString = Buffer.from(JSON.stringify(fullPayload)).toString('base64url')
  
  const signature = crypto
    .createHmac('sha256', CLIENT_IMPERSONATION_SECRET)
    .update(payloadString)
    .digest('base64url')

  return `${payloadString}.${signature}`
}

/**
 * Verify a client impersonation token
 */
export function verifyClientImpersonationToken(token: string): ClientImpersonationPayload | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 2) return null

    const [payloadString, signature] = parts

    const expectedSignature = crypto
      .createHmac('sha256', CLIENT_IMPERSONATION_SECRET)
      .update(payloadString)
      .digest('base64url')

    const signatureBuffer = Buffer.from(signature)
    const expectedBuffer = Buffer.from(expectedSignature)
    
    if (signatureBuffer.length !== expectedBuffer.length) return null
    if (!crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) return null

    const payload: ClientImpersonationPayload = JSON.parse(
      Buffer.from(payloadString, 'base64url').toString('utf-8')
    )

    const now = Math.floor(Date.now() / 1000)
    if (payload.exp < now) return null
    if (payload.iat > now + 5) return null

    return payload
  } catch {
    return null
  }
}

