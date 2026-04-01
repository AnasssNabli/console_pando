/**
 * Manual sync script - same logic as /api/admin/payments/sync
 * Syncs Stripe transactions to payments table
 */

import { PrismaClient } from '@prisma/client'
import Stripe from 'stripe'

const prisma = new PrismaClient()
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-12-18.acacia',
})

interface SyncResult {
  imported: number
  updated: number
  emailsFixed: number
  countriesFixed: number
  errors: string[]
}

async function syncStripePayments(limit: number): Promise<SyncResult> {
  const result: SyncResult = {
    imported: 0,
    updated: 0,
    emailsFixed: 0,
    countriesFixed: 0,
    errors: [],
  }

  try {
    console.log(`[Sync] Starting sync with limit: ${limit}`)
    
    // Get all existing payment external_ids
    const existingPaymentIds = await prisma.payments.findMany({
      select: { external_id: true },
      where: { 
        external_id: { not: null },
        payment_method: 'stripe'
      },
    })
    const existingIds = new Set(existingPaymentIds.map((p) => p.external_id))
    console.log(`[Sync] Found ${existingIds.size} existing payments in payments table`)

    // Find stripe transactions that are NOT yet in payments table
    // Get all stripe charge IDs - ordered by oldest first (ASC)
    const allStripeChargeIds = await prisma.stripe_transactions.findMany({
      select: { stripe_charge_id: true },
      orderBy: { created_at: 'asc' }, // Oldest first
    })
    
    console.log(`[Sync] Found ${allStripeChargeIds.length} total Stripe transactions`)
    
    // Filter to find missing ones
    const missingChargeIds = allStripeChargeIds
      .filter(t => !existingIds.has(t.stripe_charge_id))
      .slice(0, limit)
      .map(t => t.stripe_charge_id)
    
    console.log(`[Sync] Found ${missingChargeIds.length} missing transactions to sync`)
    
    if (missingChargeIds.length === 0) {
      console.log('[Sync] All transactions already synced, fixing missing data...')
      // All synced, just fix missing data
      const fixResults = await fixMissingData()
      result.emailsFixed = fixResults.emailsFixed
      result.countriesFixed = fixResults.countriesFixed
      return result
    }

    // Get the actual transactions to sync - oldest first
    const stripeTransactions = await prisma.stripe_transactions.findMany({
      where: {
        stripe_charge_id: { in: missingChargeIds }
      },
      orderBy: { created_at: 'asc' }, // Oldest first
    })

    console.log(`[Sync] Processing ${stripeTransactions.length} transactions...`)

    for (const txn of stripeTransactions) {
      try {
        // Skip if already exists
        if (existingIds.has(txn.stripe_charge_id)) {
          continue
        }

        const payload = txn.raw_payload as Record<string, unknown>
        const billingDetails = payload?.billing_details as Record<string, unknown> | undefined
        const billingAddress = billingDetails?.address as Record<string, unknown> | undefined
        const paymentMethodDetails = payload?.payment_method_details as Record<string, unknown> | undefined
        const cardDetails = paymentMethodDetails?.card as Record<string, unknown> | undefined

        // Try to get customer email and name
        let customerEmail =
          txn.user_email ||
          billingDetails?.email ||
          payload?.receipt_email
        let customerName = billingDetails?.name as string | null
        
        // Try to get country - prioritize billing address, then card country
        let customerCountry = txn.user_country || billingAddress?.country as string | null
        let customerCountryCode = txn.country_code || billingAddress?.country as string | null
        
        // Fallback to card country if no billing country
        if (!customerCountryCode && cardDetails?.country) {
          customerCountryCode = cardDetails.country as string
          customerCountry = cardDetails.country as string
        }

        // If missing data and we have a customer ID, fetch from Stripe
        const customerId = payload?.customer
        if (
          (!customerEmail || !customerCountryCode) &&
          customerId &&
          typeof customerId === 'string' &&
          customerId.startsWith('cus_')
        ) {
          try {
            const customer = await stripe.customers.retrieve(customerId)
            if (customer && !('deleted' in customer && customer.deleted)) {
              if (!customerEmail) {
                customerEmail = customer.email || null
              }
              if (!customerName) {
                customerName = customer.name || null
              }
              // Get country from customer address
              if (!customerCountryCode && customer.address?.country) {
                customerCountryCode = customer.address.country
                customerCountry = customer.address.country
              }
            }
          } catch {
            // Customer might be deleted
          }
        }

        // Determine payment type
        let paymentType = txn.type || 'charge'
        if (txn.metadata) {
          const meta = txn.metadata as Record<string, unknown>
          if (meta.type === 'token_topup' || meta.topup_type) {
            paymentType = 'token_topup'
          } else if (meta.type === 'subscription' || meta.subscription_id) {
            paymentType = 'subscription'
          }
        }

        // Get card info (using cardDetails already defined above)
        const cardBrand = (cardDetails?.brand as string) || null
        const cardLast4 = (cardDetails?.last4 as string) || null
        const paymentMethodType = (paymentMethodDetails?.type as string) || 'card'

        // Try to find client by email if we have customer email but no client_id
        let clientId = txn.user_id
        if (!clientId && customerEmail) {
          const client = await prisma.clients.findFirst({
            where: { email: customerEmail },
            select: { id: true }
          })
          if (client) {
            clientId = client.id
            // Also update customer_name and country from client if missing
            if (!customerName || !customerCountry) {
              const fullClient = await prisma.clients.findUnique({
                where: { id: client.id },
                select: { name: true, country: true, country_code: true }
              })
              if (fullClient) {
                if (!customerName) customerName = fullClient.name
                if (!customerCountry) customerCountry = fullClient.country
                if (!customerCountryCode) customerCountryCode = fullClient.country_code
              }
            }
          }
        }

        // Create payment record
        await prisma.payments.create({
          data: {
            customer_name: customerName as string | null,
            customer_email: customerEmail as string | null,
            customer_country: customerCountry as string | null,
            customer_country_code: customerCountryCode as string | null,
            amount: txn.amount,
            amount_usd: txn.amount_usd,
            fee: txn.fee,
            fee_usd: txn.fee_usd,
            net_amount: txn.net_amount,
            net_amount_usd: txn.net_amount_usd,
            currency: txn.currency,
            payment_method: 'stripe',
            payment_type: paymentMethodType,
            card_brand: cardBrand,
            card_last4: cardLast4,
            status: txn.status,
            type: paymentType,
            description: txn.description,
            organization_id: null,
            client_id: clientId,
            external_id: txn.stripe_charge_id,
            metadata: txn.metadata,
            raw_payload: txn.raw_payload,
            created_at: txn.created_at,
          },
        })

        result.imported++
        existingIds.add(txn.stripe_charge_id)
        
        if (result.imported % 50 === 0) {
          console.log(`[Sync] Imported ${result.imported} payments so far...`)
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        result.errors.push(`Error processing ${txn.stripe_charge_id}: ${message}`)
        console.error(`[Sync] Error processing ${txn.stripe_charge_id}:`, message)
      }
    }

    console.log(`[Sync] Imported ${result.imported} payments`)

    // Fix missing emails and countries
    console.log('[Sync] Fixing missing emails and countries...')
    const fixResults = await fixMissingData()
    result.emailsFixed = fixResults.emailsFixed
    result.countriesFixed = fixResults.countriesFixed
    
    console.log(`[Sync] Fixed ${result.emailsFixed} emails and ${result.countriesFixed} countries`)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    result.errors.push(`Sync error: ${message}`)
    console.error('[Sync] Fatal error:', message)
  }

  return result
}

async function fixMissingData(): Promise<{ emailsFixed: number; countriesFixed: number }> {
  let emailsFixed = 0
  let countriesFixed = 0

  // Get payments with missing email or country
  const payments = await prisma.payments.findMany({
    where: {
      OR: [
        { customer_email: null },
        { customer_country_code: null },
      ],
      external_id: { not: null },
    },
    take: 100,
  })

  for (const payment of payments) {
    try {
      const stripeTxn = await prisma.stripe_transactions.findFirst({
        where: { stripe_charge_id: payment.external_id! },
      })

      if (!stripeTxn) continue

      const payload = stripeTxn.raw_payload as Record<string, unknown>
      const billingDetails = payload?.billing_details as Record<string, unknown> | undefined
      const billingAddress = billingDetails?.address as Record<string, unknown> | undefined
      const paymentMethodDetails = payload?.payment_method_details as Record<string, unknown> | undefined
      const cardDetails = paymentMethodDetails?.card as Record<string, unknown> | undefined

      let email = payment.customer_email
      let name = payment.customer_name
      let countryCode = payment.customer_country_code
      let country = payment.customer_country
      
      let needsUpdate = false

      // Fix email if missing
      if (!email) {
        email = (stripeTxn.user_email ||
          billingDetails?.email ||
          payload?.receipt_email) as string | null
      }
      
      // Fix country if missing
      if (!countryCode) {
        countryCode = (stripeTxn.country_code ||
          billingAddress?.country ||
          cardDetails?.country) as string | null
        if (countryCode) {
          country = countryCode
        }
      }

      // If still missing data, fetch from Stripe customer
      const customerId = payload?.customer
      if (
        (!email || !countryCode) &&
        customerId &&
        typeof customerId === 'string' &&
        customerId.startsWith('cus_')
      ) {
        try {
          const customer = await stripe.customers.retrieve(customerId)
          if (customer && !('deleted' in customer && customer.deleted)) {
            if (!email) {
              email = customer.email || null
            }
            if (!name) {
              name = customer.name || null
            }
            if (!countryCode && customer.address?.country) {
              countryCode = customer.address.country
              country = customer.address.country
            }
            if (!countryCode && customer.address?.country) {
              countryCode = customer.address.country
              country = customer.address.country
            }
          }
        } catch {
          // Ignore customer fetch errors
        }
      }

      // Try to find and associate client by email if we have email but no client_id
      let clientId = payment.client_id
      if (!clientId && email) {
        const client = await prisma.clients.findFirst({
          where: { email: email },
          select: { id: true, name: true, country: true, country_code: true }
        })
        if (client) {
          clientId = client.id
          // Also update name and country from client if missing
          if (!name) name = client.name
          if (!country) country = client.country
          if (!countryCode) countryCode = client.country_code
        }
      }

      // Update if we have new data
      const updateData: Record<string, string | null> = {}
      
      if (email && !payment.customer_email) {
        updateData.customer_email = email
        needsUpdate = true
      }
      if (name && !payment.customer_name) {
        updateData.customer_name = name
      }
      if (countryCode && !payment.customer_country_code) {
        updateData.customer_country_code = countryCode
        updateData.customer_country = country
        needsUpdate = true
      }
      if (clientId && !payment.client_id) {
        updateData.client_id = clientId
        needsUpdate = true
      }

      if (Object.keys(updateData).length > 0) {
        await prisma.payments.update({
          where: { id: payment.id },
          data: updateData,
        })
        
        if (updateData.customer_email) emailsFixed++
        if (updateData.customer_country_code) countriesFixed++
      }
    } catch {
      // Continue on error
    }
  }

  return { emailsFixed, countriesFixed }
}

async function main() {
  console.log('='.repeat(60))
  console.log('[Manual Sync] Starting payment sync...')
  console.log('='.repeat(60))
  
  const limit = 200 // Same as sync button
  const result = await syncStripePayments(limit)
  
  console.log('='.repeat(60))
  console.log('[Manual Sync] Sync completed!')
  console.log(`  - Imported: ${result.imported}`)
  console.log(`  - Updated: ${result.updated}`)
  console.log(`  - Emails fixed: ${result.emailsFixed}`)
  console.log(`  - Countries fixed: ${result.countriesFixed}`)
  console.log(`  - Errors: ${result.errors.length}`)
  if (result.errors.length > 0) {
    console.log('  - Error details:', result.errors.slice(0, 5))
  }
  console.log('='.repeat(60))
  
  await prisma.$disconnect()
}

main().catch((err) => {
  console.error('[Manual Sync] Fatal error:', err)
  process.exit(1)
})


