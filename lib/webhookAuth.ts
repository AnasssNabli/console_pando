import { createHmac, timingSafeEqual } from 'crypto'

/**
 * Webhook signature verification for Platform → Console communication
 * Uses HMAC-SHA256 with a shared secret
 * Supports both V1 (THB) and V2 (GBP) Stripe accounts
 */

const WEBHOOK_SECRETS: Record<string, string> = {
  v1: process.env.STRIPE_V1_WEBHOOK_SECRET || '',
  v2: process.env.STRIPE_V2_WEBHOOK_SECRET || ''
}

interface VerifySignatureResult {
  valid: boolean
  error?: string
}

/**
 * Get the webhook secret for a specific version
 * @param version - 'v1' or 'v2'
 * @returns The webhook secret or empty string if not configured
 */
export function getWebhookSecret(version: 'v1' | 'v2' = 'v2'): string {
  return WEBHOOK_SECRETS[version] || WEBHOOK_SECRETS.v2
}

/**
 * Generate HMAC-SHA256 signature for webhook payload
 * @param payload - The raw request body as string
 * @param secret - The shared webhook secret
 * @returns The hex-encoded signature
 */
export function generateSignature(payload: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(payload)
    .digest('hex')
}

/**
 * Verify webhook signature from Platform using a specific secret
 */
function verifyWithSecret(
  payload: string,
  signatureHeader: string,
  secret: string,
  toleranceSeconds: number
): VerifySignatureResult {
  try {
    // Parse header: t=<timestamp>,v1=<signature>
    const elements = signatureHeader.split(',')
    const timestampPart = elements.find(e => e.startsWith('t='))
    const signaturePart = elements.find(e => e.startsWith('v1='))

    if (!timestampPart || !signaturePart) {
      return { valid: false, error: 'Invalid signature header format' }
    }

    const timestamp = parseInt(timestampPart.replace('t=', ''), 10)
    const providedSignature = signaturePart.replace('v1=', '')

    // Check timestamp tolerance (prevent replay attacks)
    const now = Math.floor(Date.now() / 1000)
    if (Math.abs(now - timestamp) > toleranceSeconds) {
      return { valid: false, error: 'Signature timestamp expired' }
    }

    // Generate expected signature: HMAC-SHA256(timestamp.payload)
    const signedPayload = `${timestamp}.${payload}`
    const expectedSignature = generateSignature(signedPayload, secret)

    // Timing-safe comparison to prevent timing attacks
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
    return { valid: false, error: 'Signature verification failed' }
  }
}

/**
 * Verify webhook signature from Platform
 * 
 * Expected header format: `x-webhook-signature: t=<timestamp>,v1=<signature>`
 * - timestamp: Unix timestamp when signature was created
 * - signature: HMAC-SHA256 of `timestamp.payload`
 * 
 * Tries both V1 and V2 secrets since the version is inside the payload
 * and we need to verify before parsing.
 * 
 * @param payload - The raw request body as string
 * @param signatureHeader - The x-webhook-signature header value
 * @param toleranceSeconds - Max age of signature in seconds (default: 300 = 5 minutes)
 */
export function verifyWebhookSignature(
  payload: string,
  signatureHeader: string | null,
  toleranceSeconds: number = 300
): VerifySignatureResult {
  const v1Secret = WEBHOOK_SECRETS.v1
  const v2Secret = WEBHOOK_SECRETS.v2
  
  if (!v1Secret && !v2Secret) {
    console.error('No webhook secrets configured (STRIPE_V1_WEBHOOK_SECRET or STRIPE_V2_WEBHOOK_SECRET)')
    return { valid: false, error: 'Webhook secret not configured' }
  }

  if (!signatureHeader) {
    return { valid: false, error: 'Missing signature header' }
  }

  // Try V2 secret first (more common)
  if (v2Secret) {
    const v2Result = verifyWithSecret(payload, signatureHeader, v2Secret, toleranceSeconds)
    if (v2Result.valid) {
      return v2Result
    }
  }

  // Try V1 secret
  if (v1Secret) {
    const v1Result = verifyWithSecret(payload, signatureHeader, v1Secret, toleranceSeconds)
    if (v1Result.valid) {
      return v1Result
    }
  }

  // Both failed
  console.error('Webhook signature verification failed with both V1 and V2 secrets')
  return { valid: false, error: 'Signature mismatch' }
}

/**
 * Create signature header for sending webhooks (for testing or Platform use)
 * @param payload - The request body as string
 * @param version - The Stripe account version ('v1' or 'v2')
 * @returns The complete signature header value
 */
export function createSignatureHeader(payload: string, version: 'v1' | 'v2' = 'v2'): string {
  const secret = getWebhookSecret(version)
  const timestamp = Math.floor(Date.now() / 1000)
  const signedPayload = `${timestamp}.${payload}`
  const signature = generateSignature(signedPayload, secret)
  return `t=${timestamp},v1=${signature}`
}
