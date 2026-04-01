import { createHmac, timingSafeEqual } from 'crypto'

/**
 * Stripe webhook signature verification
 * Stripe uses the same format as our custom signature:
 * Header: stripe-signature: t=timestamp,v1=signature
 * Signed payload: timestamp.rawBody
 */

const WEBHOOK_SECRETS: Record<string, string> = {
  v1: process.env.STRIPE_V1_WEBHOOK_SECRET || '',
  v2: process.env.STRIPE_V2_WEBHOOK_SECRET || ''
}

interface VerifyResult {
  valid: boolean
  error?: string
}

/**
 * Verify Stripe webhook signature
 * @param payload - Raw request body
 * @param signatureHeader - The stripe-signature header value
 * @param version - 'v1' or 'v2' to select the correct secret
 * @param toleranceSeconds - Max age of signature (default 300 = 5 minutes)
 */
export function verifyStripeSignature(
  payload: string,
  signatureHeader: string,
  version: 'v1' | 'v2' = 'v2',
  toleranceSeconds: number = 300
): VerifyResult {
  const secret = WEBHOOK_SECRETS[version]
  
  if (!secret) {
    console.error(`STRIPE_${version.toUpperCase()}_WEBHOOK_SECRET is not configured`)
    return { valid: false, error: 'Webhook secret not configured' }
  }

  try {
    // Parse Stripe signature header: t=timestamp,v1=signature
    const elements = signatureHeader.split(',')
    const timestampStr = elements.find(e => e.startsWith('t='))
    const signatureStr = elements.find(e => e.startsWith('v1='))

    if (!timestampStr || !signatureStr) {
      return { valid: false, error: 'Invalid signature header format' }
    }

    const timestamp = parseInt(timestampStr.replace('t=', ''), 10)
    const providedSignature = signatureStr.replace('v1=', '')

    // Check timestamp tolerance
    const now = Math.floor(Date.now() / 1000)
    if (Math.abs(now - timestamp) > toleranceSeconds) {
      return { valid: false, error: 'Signature timestamp expired' }
    }

    // Stripe signs: timestamp.payload
    const signedPayload = `${timestamp}.${payload}`
    const expectedSignature = createHmac('sha256', secret)
      .update(signedPayload)
      .digest('hex')

    // Timing-safe comparison
    const providedBuffer = Buffer.from(providedSignature, 'hex')
    const expectedBuffer = Buffer.from(expectedSignature, 'hex')

    if (providedBuffer.length !== expectedBuffer.length) {
      return { valid: false, error: 'Invalid signature' }
    }

    const valid = timingSafeEqual(providedBuffer, expectedBuffer)
    
    if (!valid) {
      return { valid: false, error: 'Signature mismatch' }
    }

    return { valid: true }
  } catch (error) {
    console.error('Stripe signature verification error:', error)
    return { valid: false, error: 'Signature verification failed' }
  }
}


