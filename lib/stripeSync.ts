/**
 * Shared Stripe Transaction Sync Function
 * 
 * This function is used by both:
 * - Cron job (scripts/import-stripe-transactions.ts)
 * - Manual sync button (app/api/admin/stripe/sync/transactions/route.ts)
 * 
 * Always fetches transactions from the last 24 hours to ensure no recent payments are missed.
 */

import Stripe from 'stripe'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Currency conversion rates (matching webhook logic)
const CONVERSION_RATES: Record<string, number> = {
  thb: 0.032,
  gbp: 1.35,
  eur: 1.08,
  usd: 1.0,
}

function convertToUsd(amount: number, currency: string): number {
  const rate = CONVERSION_RATES[currency.toLowerCase()] || 1.0
  return parseFloat((amount * rate).toFixed(2))
}

function getCountryCode(country: string | null): string | null {
  if (!country) return null
  if (country.length === 2) return country.toUpperCase()
  
  const countryMap: Record<string, string> = {
    'United States': 'US',
    'United Kingdom': 'GB',
    'Thailand': 'TH',
    'France': 'FR',
    'Germany': 'DE',
    'Morocco': 'MA',
    'Spain': 'ES',
    'Italy': 'IT',
    'Canada': 'CA',
    'Australia': 'AU',
  }
  return countryMap[country] || country.toUpperCase().slice(0, 2)
}

export interface SyncTransactionsResult {
  chargesProcessed: number
  chargesNew: number
  chargesUpdated: number
  chargesErrors: number
  refundsProcessed: number
  refundsNew: number
  refundsUpdated: number
  refundsErrors: number
  totalProcessed: number
  totalNew: number
  totalUpdated: number
  totalErrors: number
}

export interface SyncTransactionsOptions {
  stripe: Stripe
  startDate?: Date
  endDate?: Date
  maxCharges?: number
  maxRefunds?: number
  alwaysFetchLast24Hours?: boolean // Default: true
}

/**
 * Sync Stripe transactions (charges and refunds) to stripe_transactions table
 * Always fetches last 24 hours to ensure no recent payments are missed
 */
export async function syncStripeTransactions(
  options: SyncTransactionsOptions
): Promise<SyncTransactionsResult> {
  const {
    stripe,
    startDate,
    endDate,
    maxCharges = 200,
    maxRefunds = 100,
    alwaysFetchLast24Hours = true,
  } = options

  const result: SyncTransactionsResult = {
    chargesProcessed: 0,
    chargesNew: 0,
    chargesUpdated: 0,
    chargesErrors: 0,
    refundsProcessed: 0,
    refundsNew: 0,
    refundsUpdated: 0,
    refundsErrors: 0,
    totalProcessed: 0,
    totalNew: 0,
    totalUpdated: 0,
    totalErrors: 0,
  }

  // Always fetch recent charges (last 24 hours) to catch any missed transactions
  const oneDayAgo = Math.floor((Date.now() - 24 * 60 * 60 * 1000) / 1000)
  const processedIds = new Set<string>()

  // ========== SYNC CHARGES ==========
  if (alwaysFetchLast24Hours) {
    console.log(`[Stripe Sync] Fetching charges from last 24 hours (since ${new Date(oneDayAgo * 1000).toISOString()})...`)
    const recentParams: Stripe.ChargeListParams = {
      limit: 100,
      created: { gte: oneDayAgo },
    }
    
    const recentCharges = await stripe.charges.list(recentParams)
    console.log(`[Stripe Sync] Fetched ${recentCharges.data.length} recent charges`)
    
    // Process recent charges first
    for (const charge of recentCharges.data) {
      const chargeResult = await processCharge(stripe, charge)
      result.chargesProcessed++
      if (chargeResult.isNew) result.chargesNew++
      else if (chargeResult.isUpdated) result.chargesUpdated++
      if (!chargeResult.success) result.chargesErrors++
      processedIds.add(charge.id)
    }
  }

  // Continue with cursor-based pagination if custom dates are provided and we haven't reached the limit
  if ((startDate || endDate) && result.chargesProcessed < maxCharges) {
    const listParams: Stripe.ChargeListParams = {
      limit: 100,
    }

    if (startDate) {
      listParams.created = { gte: Math.floor(startDate.getTime() / 1000) }
    }
    if (endDate) {
      if (!listParams.created) listParams.created = {}
      listParams.created.lte = Math.floor(endDate.getTime() / 1000)
    }

    let hasMore = true
    let startingAfter: string | undefined = undefined

    while (hasMore && result.chargesProcessed < maxCharges) {
      const params = { ...listParams }
      if (startingAfter) {
        params.starting_after = startingAfter
      }

      const remaining = maxCharges - result.chargesProcessed
      if (remaining < params.limit) {
        params.limit = remaining
      }

      const charges = await stripe.charges.list(params)

      for (const charge of charges.data) {
        // Skip if already processed in recent charges
        if (processedIds.has(charge.id)) {
          continue
        }

        const chargeResult = await processCharge(stripe, charge)
        result.chargesProcessed++
        if (chargeResult.isNew) result.chargesNew++
        else if (chargeResult.isUpdated) result.chargesUpdated++
        if (!chargeResult.success) result.chargesErrors++
      }

      hasMore = charges.has_more && result.chargesProcessed < maxCharges
      if (charges.data.length > 0) {
        startingAfter = charges.data[charges.data.length - 1].id
      } else {
        hasMore = false
      }

      if (result.chargesProcessed >= maxCharges) {
        console.log(`[Stripe Sync] Reached limit of ${maxCharges} charges`)
        break
      }
    }
  }

  // ========== SYNC REFUNDS ==========
  const processedRefundIds = new Set<string>()

  if (alwaysFetchLast24Hours) {
    console.log(`[Stripe Sync] Fetching refunds from last 24 hours (since ${new Date(oneDayAgo * 1000).toISOString()})...`)
    const recentRefundParams: Stripe.RefundListParams = {
      limit: 100,
      created: { gte: oneDayAgo },
    }
    
    const recentRefunds = await stripe.refunds.list(recentRefundParams)
    console.log(`[Stripe Sync] Fetched ${recentRefunds.data.length} recent refunds`)
    
    // Process recent refunds first
    for (const refund of recentRefunds.data) {
      const refundResult = await processRefund(stripe, refund)
      result.refundsProcessed++
      if (refundResult.isNew) result.refundsNew++
      else if (refundResult.isUpdated) result.refundsUpdated++
      if (!refundResult.success) result.refundsErrors++
      processedRefundIds.add(refund.id)
    }
  }

  // Continue with cursor-based pagination for refunds if custom dates are provided
  if ((startDate || endDate) && result.refundsProcessed < maxRefunds) {
    const refundParams: Stripe.RefundListParams = {
      limit: 100,
    }

    if (startDate) {
      refundParams.created = { gte: Math.floor(startDate.getTime() / 1000) }
    }
    if (endDate) {
      if (!refundParams.created) refundParams.created = {}
      refundParams.created.lte = Math.floor(endDate.getTime() / 1000)
    }

    let refundHasMore = true
    let refundStartingAfter: string | undefined = undefined

    while (refundHasMore && result.refundsProcessed < maxRefunds) {
      const params = { ...refundParams }
      if (refundStartingAfter) {
        params.starting_after = refundStartingAfter
      }

      const remaining = maxRefunds - result.refundsProcessed
      if (remaining < params.limit) {
        params.limit = remaining
      }

      const refunds = await stripe.refunds.list(params)

      for (const refund of refunds.data) {
        // Skip if already processed in recent refunds
        if (processedRefundIds.has(refund.id)) {
          continue
        }

        const refundResult = await processRefund(stripe, refund)
        result.refundsProcessed++
        if (refundResult.isNew) result.refundsNew++
        else if (refundResult.isUpdated) result.refundsUpdated++
        if (!refundResult.success) result.refundsErrors++
      }

      refundHasMore = refunds.has_more && result.refundsProcessed < maxRefunds
      if (refunds.data.length > 0) {
        refundStartingAfter = refunds.data[refunds.data.length - 1].id
      } else {
        refundHasMore = false
      }

      if (result.refundsProcessed >= maxRefunds) {
        console.log(`[Stripe Sync] Reached limit of ${maxRefunds} refunds`)
        break
      }
    }
  }

  // Calculate totals
  result.totalProcessed = result.chargesProcessed + result.refundsProcessed
  result.totalNew = result.chargesNew + result.refundsNew
  result.totalUpdated = result.chargesUpdated + result.refundsUpdated
  result.totalErrors = result.chargesErrors + result.refundsErrors

  return result
}

async function processCharge(
  stripe: Stripe,
  charge: Stripe.Charge
): Promise<{ success: boolean; isNew: boolean; isUpdated: boolean }> {
  try {
    // Get balance transaction for fee details
    let fee = 0
    let feeCurrency: string | null = null

    if (charge.balance_transaction) {
      try {
        const balanceTx = await stripe.balanceTransactions.retrieve(
          typeof charge.balance_transaction === 'string'
            ? charge.balance_transaction
            : charge.balance_transaction.id
        )
        fee = balanceTx.fee / 100
        feeCurrency = balanceTx.currency
      } catch (err) {
        console.warn(`[Stripe Sync] Could not fetch balance tx for ${charge.id}`)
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
    let userEmail = charge.receipt_email || 
                     charge.billing_details?.email || 
                     (charge.customer && typeof charge.customer === 'object' && !('deleted' in charge.customer) ? (charge.customer as Stripe.Customer).email : null) ||
                     null
    const userPhone = charge.billing_details?.phone ||
                     (charge.customer && typeof charge.customer === 'object' && !('deleted' in charge.customer) ? (charge.customer as Stripe.Customer).phone : null) ||
                     null
    let userCountry = charge.billing_details?.address?.country ||
                       (charge.source && typeof charge.source === 'object' && 'country' in charge.source
                         ? (charge.source as any).country
                         : null)
    
    // If email is missing but we have a customer ID, fetch from Stripe
    if (!userEmail && charge.customer && typeof charge.customer === 'string' && charge.customer.startsWith('cus_')) {
      try {
        const customer = await stripe.customers.retrieve(charge.customer)
        if (customer && !('deleted' in customer && customer.deleted)) {
          userEmail = customer.email || null
          if (!userCountry && customer.address?.country) {
            userCountry = customer.address.country
          }
        }
      } catch (err) {
        // Customer might be deleted or not accessible
      }
    }
    
    const countryCode = getCountryCode(userCountry)

    // Extract payment method type
    const paymentMethodType = charge.payment_method_details?.type || null

    // Check if transaction exists
    const existing = await prisma.stripe_transactions.findUnique({
      where: { stripe_charge_id: charge.id }
    })

    const transactionData = {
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
      stripe_account_version: 'v1',
      metadata: charge.metadata && Object.keys(charge.metadata).length > 0 ? charge.metadata : null,
      customer_metadata: null,
      raw_payload: charge as any,
      created_at: new Date(charge.created * 1000),
    }

    if (existing) {
      // Preserve existing user_id and customer_metadata
      const preservedUserId = existing.user_id || transactionData.user_id
      const preservedCustomerMetadata = existing.customer_metadata || transactionData.customer_metadata
      
      await prisma.stripe_transactions.update({
        where: { id: existing.id },
        data: {
          ...transactionData,
          user_id: preservedUserId,
          customer_metadata: preservedCustomerMetadata,
        }
      })
      return { success: true, isNew: false, isUpdated: true }
    } else {
      await prisma.stripe_transactions.create({
        data: transactionData
      })
      return { success: true, isNew: true, isUpdated: false }
    }
  } catch (err) {
    console.error(`[Stripe Sync] Error processing charge ${charge.id}:`, err)
    return { success: false, isNew: false, isUpdated: false }
  }
}

async function processRefund(
  stripe: Stripe,
  refund: Stripe.Refund
): Promise<{ success: boolean; isNew: boolean; isUpdated: boolean }> {
  try {
    // Get the original charge to extract customer info
    let originalCharge: Stripe.Charge | null = null
    try {
      if (typeof refund.charge === 'string') {
        originalCharge = await stripe.charges.retrieve(refund.charge)
      } else if (refund.charge) {
        originalCharge = refund.charge as Stripe.Charge
      }
    } catch (err) {
      console.warn(`[Stripe Sync] Failed to fetch original charge for refund ${refund.id}:`, err)
    }

    // Calculate amounts (Stripe amounts are in cents)
    const refundAmount = refund.amount / 100
    const refundAmountUsd = convertToUsd(refundAmount, refund.currency)

    // Extract user info from original charge if available
    const userEmail = originalCharge?.receipt_email || 
                     originalCharge?.billing_details?.email || 
                     (originalCharge?.customer && typeof originalCharge.customer === 'object' && !('deleted' in originalCharge.customer) ? (originalCharge.customer as Stripe.Customer).email : null) ||
                     null
    const userPhone = originalCharge?.billing_details?.phone ||
                     (originalCharge?.customer && typeof originalCharge.customer === 'object' && !('deleted' in originalCharge.customer) ? (originalCharge.customer as Stripe.Customer).phone : null) ||
                     null
    const userCountry = originalCharge?.billing_details?.address?.country ||
                       (originalCharge?.source && typeof originalCharge.source === 'object' && 'country' in originalCharge.source
                         ? (originalCharge.source as any).country
                         : null)
    const countryCode = getCountryCode(userCountry)

    // Get balance transaction for fee details
    let fee = 0
    let feeCurrency: string | null = null
    if (refund.balance_transaction) {
      try {
        const balanceTransaction = await stripe.balanceTransactions.retrieve(
          typeof refund.balance_transaction === 'string' 
            ? refund.balance_transaction 
            : refund.balance_transaction.id
        )
        fee = balanceTransaction.fee / 100
        feeCurrency = balanceTransaction.currency
      } catch (err) {
        console.warn(`[Stripe Sync] Failed to fetch balance transaction for refund ${refund.id}:`, err)
      }
    }

    const feeUsd = convertToUsd(fee, feeCurrency || refund.currency)
    const netAmountUsd = refundAmountUsd - feeUsd

    // Check if refund exists (use refund ID as stripe_charge_id since it's unique)
    const existing = await prisma.stripe_transactions.findUnique({
      where: { stripe_charge_id: refund.id }
    })

    const refundData = {
      stripe_charge_id: refund.id,
      stripe_payment_intent: typeof originalCharge?.payment_intent === 'string' ? originalCharge.payment_intent : originalCharge?.payment_intent?.id || null,
      stripe_customer_id: typeof originalCharge?.customer === 'string' ? originalCharge.customer : originalCharge?.customer?.id || null,
      stripe_invoice_id: typeof originalCharge?.invoice === 'string' ? originalCharge.invoice : originalCharge?.invoice?.id || null,
      stripe_balance_tx_id: typeof refund.balance_transaction === 'string' 
        ? refund.balance_transaction 
        : refund.balance_transaction?.id || null,
      user_id: null,
      user_email: userEmail,
      user_phone: userPhone,
      user_country: userCountry,
      country_code: countryCode,
      amount: refundAmount,
      fee,
      net_amount: refundAmount - fee,
      amount_refunded: 0,
      currency: refund.currency,
      fee_currency: feeCurrency,
      amount_usd: refundAmountUsd,
      fee_usd: feeUsd,
      net_amount_usd: netAmountUsd,
      status: refund.status || 'succeeded',
      type: 'refund',
      description: refund.reason || refund.description || `Refund for charge ${typeof refund.charge === 'string' ? refund.charge : refund.charge?.id}`,
      payment_method_type: originalCharge?.payment_method_details?.type || null,
      receipt_url: refund.receipt_number ? `https://pay.stripe.com/receipts/${refund.receipt_number}` : null,
      stripe_account_version: 'v1',
      metadata: refund.metadata && Object.keys(refund.metadata).length > 0 ? refund.metadata : null,
      customer_metadata: null,
      raw_payload: refund as any,
      created_at: new Date(refund.created * 1000),
    }

    if (existing) {
      // Preserve existing user_id and customer_metadata
      const preservedUserId = existing.user_id || refundData.user_id
      const preservedCustomerMetadata = existing.customer_metadata || refundData.customer_metadata
      
      await prisma.stripe_transactions.update({
        where: { id: existing.id },
        data: {
          ...refundData,
          user_id: preservedUserId,
          customer_metadata: preservedCustomerMetadata,
        }
      })
      return { success: true, isNew: false, isUpdated: true }
    } else {
      await prisma.stripe_transactions.create({
        data: refundData
      })
      return { success: true, isNew: true, isUpdated: false }
    }
  } catch (err) {
    console.error(`[Stripe Sync] Error processing refund ${refund.id}:`, err)
    return { success: false, isNew: false, isUpdated: false }
  }
}

