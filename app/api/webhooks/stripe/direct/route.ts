import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { getStripeClient } from '@/lib/stripe'
import { randomUUID } from 'crypto'

export const dynamic = 'force-dynamic'

// Fixed USD conversion rates
const CONVERSION_RATES: Record<string, number> = {
  thb: 0.032,  // Thai Baht to USD
  gbp: 1.35,   // British Pounds to USD
  usd: 1.0     // USD to USD (no conversion)
}

function convertToUsd(amount: number, currency: string): number {
  const rate = CONVERSION_RATES[currency.toLowerCase()] || 1.0
  return parseFloat((amount * rate).toFixed(2))
}

function getCountryCode(country: string | null): string | null {
  if (!country) return null
  // Simple mapping - can be enhanced
  const countryMap: Record<string, string> = {
    'United States': 'US',
    'United Kingdom': 'GB',
    'Thailand': 'TH',
    // Add more mappings as needed
  }
  return countryMap[country] || country.toUpperCase().slice(0, 2)
}

// Process charge events (transactions)
async function processChargeEvent(event: Stripe.Event) {
  const charge = event.data.object as Stripe.Charge

  // Get balance transaction for fee details
  let fee = 0
  let feeCurrency: string | null = null

  if (charge.balance_transaction) {
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2025-12-15.clover' })
      const balanceTransaction = await stripe.balanceTransactions.retrieve(
        typeof charge.balance_transaction === 'string' 
          ? charge.balance_transaction 
          : charge.balance_transaction.id
      )
      fee = balanceTransaction.fee / 100 // Convert from cents
      feeCurrency = balanceTransaction.currency
    } catch (err) {
      console.warn(`Failed to fetch balance transaction for charge ${charge.id}:`, err)
    }
  }

  // Calculate amounts (Stripe amounts are in cents)
  const amount = charge.amount / 100
  const amountRefunded = charge.amount_refunded / 100
  const netAmount = amount - fee - amountRefunded

  // Calculate USD amounts
  const amountUsd = convertToUsd(amount, charge.currency)
  const feeUsd = convertToUsd(fee, feeCurrency || charge.currency)
  const netAmountUsd = parseFloat((amountUsd - feeUsd - convertToUsd(amountRefunded, charge.currency)).toFixed(2))

  // Extract user info
  const userEmail = charge.receipt_email || 
                   charge.billing_details?.email || 
                   (charge.customer && typeof charge.customer === 'object' && !('deleted' in charge.customer) ? (charge.customer as Stripe.Customer).email : null) ||
                   null
  const userPhone = charge.billing_details?.phone ||
                   (charge.customer && typeof charge.customer === 'object' && !('deleted' in charge.customer) ? (charge.customer as Stripe.Customer).phone : null) ||
                   null
  const userCountry = charge.billing_details?.address?.country ||
                     charge.source && typeof charge.source === 'object' && 'country' in charge.source
                     ? (charge.source as any).country
                     : null
  const countryCode = getCountryCode(userCountry)

  // Extract payment method type
  const paymentMethodType = charge.payment_method_details?.type || null

  // Extract stripe customer ID
  const stripeCustomerId = typeof charge.customer === 'string' ? charge.customer : charge.customer?.id || null

  // Optionally create/link organization if we have a customer ID
  if (stripeCustomerId) {
    try {
      // Check if organization exists
      const existingOrg = await prisma.organizations.findUnique({
        where: { stripe_customer_id: stripeCustomerId }
      })

      if (!existingOrg) {
        // Optionally create organization if we have customer data
        const customerName = charge.billing_details?.name || userEmail?.split('@')[0] || 'My Organization'
        
        // Only create if we have at least an email or name
        if (userEmail || charge.billing_details?.name) {
          await prisma.organizations.create({
            data: {
              name: customerName,
              contactEmail: userEmail || null,
              phoneNumber: userPhone || null,
              stripe_customer_id: stripeCustomerId
            }
          })
          console.log(`[Webhook] Created organization for customer ${stripeCustomerId}`)
        }
      }
    } catch (orgError) {
      // Don't fail transaction processing if organization creation fails
      console.warn(`[Webhook] Failed to create/link organization for customer ${stripeCustomerId}:`, orgError)
    }
  }

  // Upsert transaction
  await prisma.stripe_transactions.upsert({
    where: { stripe_charge_id: charge.id },
    create: {
      stripe_charge_id: charge.id,
      stripe_payment_intent: typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id || null,
      stripe_customer_id: typeof charge.customer === 'string' ? charge.customer : charge.customer?.id || null,
      stripe_invoice_id: typeof charge.invoice === 'string' ? charge.invoice : charge.invoice?.id || null,
      stripe_balance_tx_id: typeof charge.balance_transaction === 'string' 
        ? charge.balance_transaction 
        : charge.balance_transaction?.id || null,
      user_id: null,
      user_email: userEmail,
      user_phone: userPhone,
      user_country: userCountry,
      country_code: countryCode,
      amount,
      fee,
      net_amount: netAmount,
      amount_refunded: amountRefunded,
      currency: charge.currency,
      fee_currency: feeCurrency,
      amount_usd: amountUsd,
      fee_usd: feeUsd,
      net_amount_usd: netAmountUsd,
      status: charge.status,
      type: 'charge',
      description: charge.description || null,
      payment_method_type: paymentMethodType,
      receipt_url: charge.receipt_url || null,
      stripe_account_version: 'v1', // Default, can be enhanced
      metadata: charge.metadata && Object.keys(charge.metadata).length > 0 ? charge.metadata : null,
      customer_metadata: null,
      raw_payload: charge as any,
      created_at: new Date(charge.created * 1000),
    },
    update: {
      stripe_payment_intent: typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id || null,
      stripe_customer_id: typeof charge.customer === 'string' ? charge.customer : charge.customer?.id || null,
      stripe_invoice_id: typeof charge.invoice === 'string' ? charge.invoice : charge.invoice?.id || null,
      stripe_balance_tx_id: typeof charge.balance_transaction === 'string' 
        ? charge.balance_transaction 
        : charge.balance_transaction?.id || null,
      user_email: userEmail,
      user_phone: userPhone,
      user_country: userCountry,
      country_code: countryCode,
      amount,
      fee,
      net_amount: netAmount,
      amount_refunded: amountRefunded,
      currency: charge.currency,
      fee_currency: feeCurrency,
      amount_usd: amountUsd,
      fee_usd: feeUsd,
      net_amount_usd: netAmountUsd,
      status: charge.status,
      description: charge.description || null,
      payment_method_type: paymentMethodType,
      receipt_url: charge.receipt_url || null,
      metadata: charge.metadata && Object.keys(charge.metadata).length > 0 ? charge.metadata : null,
      raw_payload: charge as any,
    }
  })

  console.log(`[Webhook] Processed charge event: ${event.type} - ${charge.id}`)
}

// Process payout events
async function processPayoutEvent(event: Stripe.Event) {
  const payout = event.data.object as Stripe.Payout

  // Calculate amounts (Stripe amounts are in cents)
  const amount = payout.amount / 100
  const fees = (payout.fee || 0) / 100 // Handle null/undefined fees
  const net = amount - fees

  // Convert to USD
  const currency = payout.currency.toLowerCase()
  const amountUsd = convertToUsd(amount, currency)
  const feesUsd = convertToUsd(fees, currency)
  const netUsd = convertToUsd(net, currency)

  const now = new Date()

  // Upsert payout
  await prisma.stripe_payouts.upsert({
    where: { stripe_payout_id: payout.id },
    create: {
      id: crypto.randomUUID(),
      stripe_payout_id: payout.id,
      amount,
      fees,
      net,
      currency: payout.currency,
      amount_usd: amountUsd,
      fees_usd: feesUsd,
      net_usd: netUsd,
      arrival_date: new Date(payout.arrival_date * 1000),
      status: payout.status,
      description: payout.description || null,
      metadata: payout.metadata && Object.keys(payout.metadata).length > 0 ? payout.metadata : null,
      created_at: new Date(payout.created * 1000),
      updated_at: now,
    },
    update: {
      amount,
      fees,
      net,
      currency: payout.currency,
      amount_usd: amountUsd,
      fees_usd: feesUsd,
      net_usd: netUsd,
      arrival_date: new Date(payout.arrival_date * 1000),
      status: payout.status,
      description: payout.description || null,
      metadata: payout.metadata && Object.keys(payout.metadata).length > 0 ? payout.metadata : null,
      updated_at: now,
    }
  })

  console.log(`[Webhook] Processed payout event: ${event.type} - ${payout.id}`)
}

export async function POST(request: NextRequest) {
  // DISABLED: Webhooks are disabled to prevent conflicts with cron job sync
  // All Stripe data is synced via cron jobs (PM2 cron_restart) instead
  console.warn('[Webhook] Direct Stripe webhook endpoint is DISABLED. Use cron job sync instead.')
  return NextResponse.json(
    { 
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
      const secretKey = process.env.STRIPE_SECRET_KEY
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

    if (!secretKey) {
      console.error('[Webhook] STRIPE_SECRET_KEY not configured')
      return NextResponse.json(
        { error: 'Server configuration error' },
        { status: 500 }
      )
    }

    if (!webhookSecret) {
      console.error('[Webhook] STRIPE_WEBHOOK_SECRET not configured')
      return NextResponse.json(
        { error: 'Webhook secret not configured' },
        { status: 500 }
      )
    }

    // Get raw body for signature verification
    const rawBody = await request.text()
    const signature = request.headers.get('stripe-signature')

    if (!signature) {
      console.warn('[Webhook] Missing stripe-signature header')
      return NextResponse.json(
        { error: 'Missing signature' },
        { status: 400 }
      )
    }

    // Verify webhook signature using Stripe SDK
    let event: Stripe.Event
    try {
      const stripe = new Stripe(secretKey, { apiVersion: '2025-12-15.clover' })
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
    } catch (err: any) {
      console.error('[Webhook] Signature verification failed:', err.message)
      return NextResponse.json(
        { error: `Webhook signature verification failed: ${err.message}` },
        { status: 400 }
      )
    }

    console.log(`[Webhook] Received Stripe event: ${event.type} (ID: ${event.id})`)

    // Handle different event types
    switch (event.type) {
      // Charge/Transaction events
      case 'charge.succeeded':
      case 'charge.failed':
      case 'charge.refunded':
      case 'charge.updated':
      case 'charge.dispute.created':
      case 'charge.dispute.updated':
      case 'payment_intent.succeeded':
      case 'payment_intent.payment_failed':
      case 'payment_intent.canceled':
        await processChargeEvent(event)
        break

      // Payout events
      case 'payout.paid':
      case 'payout.failed':
      case 'payout.canceled':
      case 'payout.created':
      case 'payout.updated':
        await processPayoutEvent(event)
        break

      // Ignore other events
      default:
        console.log(`[Webhook] Ignoring event type: ${event.type}`)
        return NextResponse.json({ received: true, ignored: true })
    }

    return NextResponse.json({ received: true })

    } catch (error) {
      console.error('[Webhook] Error processing Stripe webhook:', error)
      return NextResponse.json(
        {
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
    endpoint: '/api/webhooks/stripe/direct',
    description: 'Stripe direct webhook receiver for transactions and payouts',
  })
}

