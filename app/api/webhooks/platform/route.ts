import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCountryCode } from '@/lib/countryCode'
import { randomUUID } from 'crypto'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-admin-key, admin-key'
}

const CONVERSION_RATES: Record<string, number> = {
  thb: 0.032,
  gbp: 1.35,
  usd: 1.0
}

function jsonResponse(data: any, status: number = 200) {
  return NextResponse.json(data, { status, headers: corsHeaders })
}

function convertToUsd(amount: number, currency: string): number {
  const rate = CONVERSION_RATES[currency.toLowerCase()] || 1.0
  return parseFloat((amount * rate).toFixed(2))
}

interface PlatformWebhookPayload {
  event: string
  version: 'v1' | 'v2'
  data: {
    stripeChargeId: string
    stripePaymentIntentId?: string
    stripeInvoiceId?: string
    stripeBalanceTxId?: string
    stripeCustomerId?: string
    amount: number
    fee: number
    netAmount: number
    amountRefunded?: number
    currency: string
    feeCurrency: string
    status: string
    type?: string
    description?: string
    paymentMethodType?: string
    receiptUrl?: string
    metadata?: Record<string, any>
    rawPayload?: any
    createdAt?: string
  }
}

async function linkToAffiliate(
  transactionData: PlatformWebhookPayload['data'],
  amountUsd: number
): Promise<{ affiliateId: string | null; conversionId: string | null; commission: number }> {
  const clickId = transactionData.metadata?.qunvert_click_id
  const userEmail = transactionData.metadata?.userEmail || transactionData.metadata?.user_email

  if (!clickId) {
    return { affiliateId: null, conversionId: null, commission: 0 }
  }

  try {
    const click = await prisma.clicks.findUnique({
      where: { click_id: clickId },
      include: { affiliates: true }
    })

    if (!click) {
      console.log(`Click not found for clickId: ${clickId}`)
      return { affiliateId: null, conversionId: null, commission: 0 }
    }

    const affiliate = click.affiliates
    const isOrganic = !affiliate

    const commission = affiliate 
      ? parseFloat(((amountUsd * affiliate.commission_rate) / 100).toFixed(2))
      : 0

    const existingConversion = await prisma.conversions.findFirst({
      where: {
        click_id: clickId,
        type: 'active_plan'
      }
    })

    let conversionId: string

    if (existingConversion) {
      await prisma.conversions.update({
        where: { id: existingConversion.id },
        data: {
          revenue: { increment: amountUsd },
          commission: { increment: commission },
          created_at: new Date()
        }
      })
      conversionId = existingConversion.id
    } else {
      conversionId = randomUUID()
      await prisma.conversions.create({
        data: {
          id: conversionId,
          affiliate_id: affiliate?.id || null,
          click_id: clickId,
          type: 'active_plan',
          plan_name: transactionData.metadata?.planName || transactionData.type || 'subscription',
          plan_price: amountUsd,
          revenue: amountUsd,
          commission,
          user_email: userEmail || null,
          is_organic: isOrganic,
          metadata: transactionData.metadata && Object.keys(transactionData.metadata).length > 0 ? transactionData.metadata : undefined
        }
      })
    }

    if (userEmail) {
      try {
        const existingClient = await prisma.users.findFirst({
          where: { email: userEmail.toLowerCase() }
        })

        if (existingClient) {
          const updateData: any = {}
          if (click?.country && !existingClient.country) {
            updateData.country = click.country
            updateData.country_code = getCountryCode(click.country)
          }
          if (Object.keys(updateData).length > 0) {
            await prisma.users.update({
              where: { id: existingClient.id },
              data: updateData
            })
          }
        }
      } catch (clientError) {
        console.error('Error updating client:', clientError)
      }
    }

    return { affiliateId: affiliate?.id || null, conversionId, commission }
  } catch (error) {
    console.error('Error linking to affiliate:', error)
    return { affiliateId: null, conversionId: null, commission: 0 }
  }
}

export async function POST(request: NextRequest) {
  let rawBody: string

  try {
    rawBody = await request.text()
  } catch (error) {
    console.error('Failed to read request body:', error)
    return jsonResponse({ error: 'Failed to read request body' }, 400)
  }

  const adminKey = request.headers.get('x-admin-key') || request.headers.get('admin-key')
  const expectedKey = process.env.ADMIN_KEY

  if (!expectedKey) {
    console.error('ADMIN_KEY is not configured')
    return jsonResponse({ error: 'Server configuration error' }, 500)
  }

  if (!adminKey || adminKey !== expectedKey) {
    console.error('Invalid admin key')
    return jsonResponse({ error: 'Unauthorized' }, 401)
  }

  let payload: PlatformWebhookPayload

  try {
    payload = JSON.parse(rawBody)
  } catch (error) {
    console.error('Failed to parse webhook payload:', error)
    return jsonResponse({ error: 'Invalid JSON payload' }, 400)
  }

  const { event, version, data } = payload

  if (!event || !data || !data.stripeChargeId) {
    return jsonResponse({ error: 'Missing required fields' }, 400)
  }

  console.log(`Processing webhook: ${event} (${version}) - Charge: ${data.stripeChargeId}`)

  try {
    const existingTransaction = await prisma.stripe_transactions.findUnique({
      where: { stripe_charge_id: data.stripeChargeId }
    })

    const amountUsd = convertToUsd(data.amount, data.currency)
    const feeUsd = convertToUsd(data.fee, data.feeCurrency)
    const netAmountUsd = parseFloat((amountUsd - feeUsd).toFixed(2))

    let affiliateLinking = { affiliateId: null as string | null, conversionId: null as string | null, commission: 0 }
    if (data.status === 'succeeded' && event === 'charge.succeeded') {
      affiliateLinking = await linkToAffiliate(data, amountUsd)
    }

    if (existingTransaction) {
      const userEmailUpdate = data.metadata?.userEmail || data.metadata?.user_email || null
      const userPhoneUpdate = data.metadata?.userPhone || data.metadata?.user_phone || null
      const userCountryUpdate = data.metadata?.userCountry || data.metadata?.user_country || null

      await prisma.stripe_transactions.update({
        where: { id: existingTransaction.id },
        data: {
          status: data.status,
          amount_refunded: data.amountRefunded || 0,
          fee: data.fee,
          fee_currency: data.feeCurrency,
          net_amount: data.netAmount,
          fee_usd: feeUsd,
          net_amount_usd: netAmountUsd,
          user_email: userEmailUpdate || existingTransaction.user_email,
          user_phone: userPhoneUpdate || existingTransaction.user_phone,
          user_country: userCountryUpdate || existingTransaction.user_country,
          raw_payload: data.rawPayload || data
        }
      })

      return jsonResponse({
        success: true,
        message: 'Transaction updated',
        transactionId: existingTransaction.id,
        action: 'updated',
        affiliateLinked: !!affiliateLinking.affiliateId
      })
    }

    const userEmail = data.metadata?.userEmail || data.metadata?.user_email || null
    const userPhone = data.metadata?.userPhone || data.metadata?.user_phone || null
    const userCountry = data.metadata?.userCountry || data.metadata?.user_country || null

    const transaction = await prisma.stripe_transactions.create({
      data: {
        stripe_charge_id: data.stripeChargeId,
        stripe_payment_intent: data.stripePaymentIntentId || null,
        stripe_customer_id: data.stripeCustomerId || null,
        stripe_invoice_id: data.stripeInvoiceId || null,
        stripe_balance_tx_id: data.stripeBalanceTxId || null,
        user_id: data.metadata?.userId || null,
        user_email: userEmail,
        user_phone: userPhone,
        user_country: userCountry,
        amount: data.amount,
        fee: data.fee,
        net_amount: data.netAmount,
        amount_refunded: data.amountRefunded || 0,
        currency: data.currency.toUpperCase(),
        fee_currency: data.feeCurrency.toUpperCase(),
        amount_usd: amountUsd,
        fee_usd: feeUsd,
        net_amount_usd: netAmountUsd,
        status: data.status,
        type: data.type || 'subscription',
        description: data.description || null,
        payment_method_type: data.paymentMethodType || null,
        receipt_url: data.receiptUrl || null,
        stripe_account_version: version,
        metadata: data.metadata && Object.keys(data.metadata).length > 0 ? data.metadata : undefined,
        raw_payload: data.rawPayload || data,
        created_at: data.createdAt ? new Date(data.createdAt) : new Date()
      }
    })

    return jsonResponse({
      success: true,
      message: 'Transaction created',
      transactionId: transaction.id,
      action: 'created',
      affiliateLinked: !!affiliateLinking.affiliateId,
      conversionId: affiliateLinking.conversionId,
      commission: affiliateLinking.commission
    })

  } catch (error) {
    console.error('Error processing webhook:', error)
    return jsonResponse({
      success: false,
      error: 'Internal processing error',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, 200)
  }
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders
  })
}
