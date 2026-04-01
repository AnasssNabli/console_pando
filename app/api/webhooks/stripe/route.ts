import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// Country name to ISO code mapping
const COUNTRY_NAME_TO_CODE: Record<string, string> = {
  'morocco': 'MA',
  'algeria': 'DZ',
  'tunisia': 'TN',
  'france': 'FR',
  'united states': 'US',
  'usa': 'US',
  'united kingdom': 'GB',
  'uk': 'GB',
  'germany': 'DE',
  'spain': 'ES',
  'italy': 'IT',
  'netherlands': 'NL',
  'belgium': 'BE',
  'canada': 'CA',
  'australia': 'AU',
  'united arab emirates': 'AE',
  'uae': 'AE',
  'saudi arabia': 'SA',
  'egypt': 'EG',
  'hong kong': 'HK',
  'singapore': 'SG',
  'japan': 'JP',
  'china': 'CN',
  'india': 'IN',
  'brazil': 'BR',
  'mexico': 'MX',
  'portugal': 'PT',
  'poland': 'PL',
  'sweden': 'SE',
  'norway': 'NO',
  'denmark': 'DK',
  'finland': 'FI',
  'switzerland': 'CH',
  'austria': 'AT',
  'ireland': 'IE',
  'new zealand': 'NZ',
  'south africa': 'ZA',
  'turkey': 'TR',
  'russia': 'RU',
  'ukraine': 'UA',
  'greece': 'GR',
  'czech republic': 'CZ',
  'romania': 'RO',
  'hungary': 'HU',
  'israel': 'IL',
  'jordan': 'JO',
  'lebanon': 'LB',
  'kuwait': 'KW',
  'qatar': 'QA',
  'bahrain': 'BH',
  'oman': 'OM',
  'pakistan': 'PK',
  'bangladesh': 'BD',
  'vietnam': 'VN',
  'thailand': 'TH',
  'malaysia': 'MY',
  'indonesia': 'ID',
  'philippines': 'PH',
  'south korea': 'KR',
  'korea': 'KR',
  'taiwan': 'TW',
  'argentina': 'AR',
  'chile': 'CL',
  'colombia': 'CO',
  'peru': 'PE',
  'nigeria': 'NG',
  'kenya': 'KE',
  'ghana': 'GH',
  'senegal': 'SN',
  'ivory coast': 'CI',
  'cameroon': 'CM',
  'libya': 'LY',
  'iraq': 'IQ',
  'syria': 'SY',
  'yemen': 'YE',
  'afghanistan': 'AF',
  'nepal': 'NP',
  'sri lanka': 'LK',
}

// Convert country name to ISO code
function getCountryCode(country: string | null): string | null {
  if (!country) return null
  // Already a 2-letter code
  if (country.length === 2) return country.toUpperCase()
  // Lookup by name
  return COUNTRY_NAME_TO_CODE[country.toLowerCase()] || null
}

/**
 * Stripe Transaction Webhook Receiver
 * 
 * Receives pre-processed transaction data from external Qunvert backend.
 * Validates X-admin-key and stores transaction data.
 * 
 * Headers:
 *   - X-admin-key: Admin key for authentication
 *   - X-Webhook-Source: qunvert-stripe
 *   - X-Stripe-Version: v1 or v2
 */
export async function POST(request: NextRequest) {
  // DISABLED: Webhooks are disabled to prevent conflicts with cron job sync
  // All Stripe data is synced via cron jobs (PM2 cron_restart) instead
  console.warn('[Webhook] Pre-processed Stripe webhook endpoint is DISABLED. Use cron job sync instead.')
  return NextResponse.json(
    { 
      success: false,
      error: 'Webhook endpoint disabled. Stripe data is synced via cron jobs.',
      message: 'This endpoint has been disabled to prevent conflicts with scheduled cron sync tasks.'
    },
    { status: 503 }
  )

  // DISABLED CODE BELOW - Kept for reference but unreachable
  // eslint-disable-next-line @typescript-eslint/no-unreachable-code
  // @ts-nocheck - Disabled code, TypeScript errors expected
  if (false) {
    try {
      // 1. Validate X-admin-key header
      const adminKey = request.headers.get('X-admin-key')
      const expectedKey = process.env.ADMIN_KEY

    if (!expectedKey) {
      console.error('[Webhook] ADMIN_KEY environment variable not set')
      return NextResponse.json(
        { success: false, error: 'Server configuration error' },
        { status: 500 }
      )
    }

    if (!adminKey || adminKey !== expectedKey) {
      console.warn('[Webhook] Invalid or missing X-admin-key')
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // 2. Parse JSON body
    const payload = await request.json()

    // Log incoming webhook
    console.log('============================================================')
    console.log(`STRIPE WEBHOOK RECEIVED: ${payload.type || 'unknown'}`)
    console.log('============================================================')
    console.log('Charge ID:', payload.stripe_charge_id)
    console.log('Amount:', payload.amount, payload.currency)
    console.log('Status:', payload.status)
    console.log('User Email:', payload.user_email)
    console.log('============================================================')

    // Validate required fields
    if (!payload.stripe_charge_id) {
      return NextResponse.json(
        { success: false, error: 'Missing required field: stripe_charge_id' },
        { status: 400 }
      )
    }

    // Convert user_id to string (might come as integer from external backend)
    const userId = payload.userId || payload.user_id
    const userIdStr = userId != null ? String(userId) : null

    // Derive country code from user_country or use provided country_code
    const countryCode = payload.country_code || getCountryCode(payload.user_country)

    // 3. Upsert to stripe_transactions using stripe_charge_id as unique key
    const transaction = await prisma.stripe_transactions.upsert({
      where: {
        stripe_charge_id: payload.stripe_charge_id
      },
      create: {
        stripe_charge_id: payload.stripe_charge_id,
        stripe_payment_intent: payload.stripe_payment_intent || null,
        stripe_customer_id: payload.stripe_customer_id || null,
        stripe_invoice_id: payload.stripe_invoice_id || null,
        stripe_balance_tx_id: payload.stripe_balance_tx_id || null,
        user_id: userIdStr,
        user_email: payload.user_email || null,
        user_phone: payload.user_phone || null,
        user_country: payload.user_country || null,
        country_code: countryCode,
        amount: payload.amount || 0,
        fee: payload.fee || 0,
        net_amount: payload.net_amount || 0,
        amount_refunded: payload.amount_refunded || 0,
        currency: payload.currency || 'USD',
        fee_currency: payload.fee_currency || null,
        amount_usd: payload.amount_usd || 0,
        fee_usd: payload.fee_usd || 0,
        net_amount_usd: payload.net_amount_usd || 0,
        status: payload.status || 'unknown',
        type: payload.type || 'charge',
        description: payload.description || null,
        payment_method_type: payload.payment_method_type || null,
        receipt_url: payload.receipt_url || null,
        stripe_account_version: payload.stripe_account_version || 'v1',
        metadata: payload.metadata || null,
        customer_metadata: payload.customer_metadata || null,
        raw_payload: payload.raw_payload || payload,
        created_at: payload.created_at ? new Date(payload.created_at) : new Date(),
      },
      update: {
        stripe_payment_intent: payload.stripe_payment_intent || null,
        stripe_customer_id: payload.stripe_customer_id || null,
        stripe_invoice_id: payload.stripe_invoice_id || null,
        stripe_balance_tx_id: payload.stripe_balance_tx_id || null,
        user_id: userIdStr,
        user_email: payload.user_email || null,
        user_phone: payload.user_phone || null,
        user_country: payload.user_country || null,
        country_code: countryCode,
        amount: payload.amount || 0,
        fee: payload.fee || 0,
        net_amount: payload.net_amount || 0,
        amount_refunded: payload.amount_refunded || 0,
        currency: payload.currency || 'USD',
        fee_currency: payload.fee_currency || null,
        amount_usd: payload.amount_usd || 0,
        fee_usd: payload.fee_usd || 0,
        net_amount_usd: payload.net_amount_usd || 0,
        status: payload.status || 'unknown',
        type: payload.type || 'charge',
        description: payload.description || null,
        payment_method_type: payload.payment_method_type || null,
        receipt_url: payload.receipt_url || null,
        stripe_account_version: payload.stripe_account_version || 'v1',
        metadata: payload.metadata || null,
        customer_metadata: payload.customer_metadata || null,
        raw_payload: payload.raw_payload || payload,
      }
    })

    console.log('[Webhook] Transaction stored successfully:', transaction.id)

    // Also upsert to unified payments table
    try {
      const paymentMethodType = payload.payment_method_type || null
      const rawPayload = payload.raw_payload || payload
      const cardBrand = rawPayload?.payment_method_details?.card?.brand || null
      const cardLast4 = rawPayload?.payment_method_details?.card?.last4 || null
      const customerName = rawPayload?.billing_details?.name || null
      
      // Determine transaction type
      const metadataType = payload.metadata?.type || payload.metadata?.transaction_type || null
      const transactionType = metadataType === 'token_topup' 
        ? 'token_topup' 
        : payload.type === 'refund' 
        ? 'refund' 
        : payload.stripe_invoice_id 
        ? 'subscription' 
        : 'charge'

      // Extract organization ID from metadata
      const orgIdFromMetadata = payload.metadata?.organizationId || payload.metadata?.organization_id || null
      const organizationId = orgIdFromMetadata ? parseInt(orgIdFromMetadata, 10) : null

      // TEMPORARILY DISABLED - Re-enable after initial sync is complete
      /* await prisma.payments.upsert({
        where: { external_id: payload.stripe_charge_id },
        create: {
          customer_name: customerName,
          customer_email: payload.user_email || null,
          customer_country: payload.user_country || null,
          customer_country_code: countryCode,
          amount: payload.amount || 0,
          amount_usd: payload.amount_usd || 0,
          fee: payload.fee || 0,
          fee_usd: payload.fee_usd || 0,
          net_amount: payload.net_amount || 0,
          net_amount_usd: payload.net_amount_usd || 0,
          currency: (payload.currency || 'USD').toUpperCase(),
          payment_method: 'stripe',
          payment_type: paymentMethodType,
          card_brand: cardBrand,
          card_last4: cardLast4,
          status: payload.status || 'unknown',
          type: transactionType,
          description: payload.description || null,
          organization_id: organizationId,
          external_id: payload.stripe_charge_id,
          metadata: payload.metadata || null,
          raw_payload: rawPayload,
          created_at: payload.created_at ? new Date(payload.created_at) : new Date(),
        },
        update: {
          customer_name: customerName,
          customer_email: payload.user_email || null,
          customer_country: payload.user_country || null,
          customer_country_code: countryCode,
          amount: payload.amount || 0,
          amount_usd: payload.amount_usd || 0,
          fee: payload.fee || 0,
          fee_usd: payload.fee_usd || 0,
          net_amount: payload.net_amount || 0,
          net_amount_usd: payload.net_amount_usd || 0,
          currency: (payload.currency || 'USD').toUpperCase(),
          payment_method: 'stripe',
          payment_type: paymentMethodType,
          card_brand: cardBrand,
          card_last4: cardLast4,
          status: payload.status || 'unknown',
          type: transactionType,
          description: payload.description || null,
          organization_id: organizationId,
          metadata: payload.metadata || null,
          raw_payload: rawPayload,
        },
      }) */
      console.log('[Webhook] Payment record synced to unified payments table')
    } catch (paymentError) {
      // Don't fail if payment sync fails, transaction is already stored
      console.error('[Webhook] Error syncing to payments table:', paymentError)
    }

    // 4. Return success response
    return NextResponse.json({
      success: true,
      transaction_id: payload.stripe_charge_id,
      message: 'Transaction recorded successfully'
    })

    } catch (error) {
      console.error('[Webhook] Error processing transaction:', error)
      
      return NextResponse.json(
        { 
          success: false, 
          error: error instanceof Error ? error.message : 'Internal server error'
        },
        { status: 500 }
      )
    }
  } // END DISABLED CODE
}

// Health check endpoint
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    endpoint: '/api/webhooks/stripe',
    description: 'Stripe transaction webhook receiver',
    headers_required: ['X-admin-key'],
    method: 'POST'
  })
}

