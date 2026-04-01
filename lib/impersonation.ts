import crypto from 'crypto'

const IMPERSONATION_SECRET = process.env.IMPERSONATION_SECRET || 'default-dev-secret-change-in-production'
const TOKEN_EXPIRY_SECONDS = 30 // Token valid for 30 seconds only

export interface ImpersonationPayload {
  affiliateId: string
  affiliateEmail: string
  affiliateName: string
  adminId: string
  adminEmail: string
  adminName: string
  nonce: string
  exp: number
  iat: number
}

/**
 * Generate a signed impersonation token for cross-domain auth
 * Token format: base64url(payload).base64url(hmac_signature)
 */
export function generateImpersonationToken(
  payload: Omit<ImpersonationPayload, 'nonce' | 'exp' | 'iat'>
): string {
  const now = Math.floor(Date.now() / 1000)
  
  const fullPayload: ImpersonationPayload = {
    ...payload,
    nonce: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_EXPIRY_SECONDS,
  }

  // Create payload string (base64url encoded)
  const payloadString = Buffer.from(JSON.stringify(fullPayload)).toString('base64url')
  
  // Create HMAC-SHA256 signature
  const signature = crypto
    .createHmac('sha256', IMPERSONATION_SECRET)
    .update(payloadString)
    .digest('base64url')

  // Return token as: payload.signature
  return `${payloadString}.${signature}`
}

/**
 * Verify an impersonation token
 * Used by the receiving server (partners.qunvert.com)
 */
export function verifyImpersonationToken(token: string): ImpersonationPayload | null {
  try {
    const parts = token.split('.')
    
    if (parts.length !== 2) {
      console.error('Invalid token format: expected 2 parts')
      return null
    }

    const [payloadString, signature] = parts

    // Verify HMAC signature
    const expectedSignature = crypto
      .createHmac('sha256', IMPERSONATION_SECRET)
      .update(payloadString)
      .digest('base64url')

    // Timing-safe comparison to prevent timing attacks
    const signatureBuffer = Buffer.from(signature)
    const expectedBuffer = Buffer.from(expectedSignature)
    
    if (signatureBuffer.length !== expectedBuffer.length) {
      console.error('Invalid signature length')
      return null
    }

    if (!crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
      console.error('Invalid signature')
      return null
    }

    // Decode payload
    const payload: ImpersonationPayload = JSON.parse(
      Buffer.from(payloadString, 'base64url').toString('utf-8')
    )

    // Check expiration
    const now = Math.floor(Date.now() / 1000)
    if (payload.exp < now) {
      console.error('Token expired:', payload.exp, 'vs now:', now)
      return null
    }

    // Check issued at is not in the future (clock skew protection)
    if (payload.iat > now + 5) {
      console.error('Token issued in the future')
      return null
    }

    return payload
  } catch (error) {
    console.error('Token verification error:', error)
    return null
  }
}

