/**
 * Sync Stripe transactions to unified payments table
 * Run via cron job or manually via API
 */

import { PrismaClient } from '@prisma/client'
import Stripe from 'stripe'

const prisma = new PrismaClient()
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '')

interface SyncResult {
  imported: number
  updated: number
  emailsFixed: number
  countriesFixed: number
  errors: string[]
}

export async function syncStripePayments(limit: number = 100): Promise<SyncResult> {
  const result: SyncResult = {
    imported: 0,
    updated: 0,
    emailsFixed: 0,
    countriesFixed: 0,
    errors: [],
  }

  try {
    // Get all existing payment external_ids
    const existingPaymentIds = await prisma.payments.findMany({
      select: { external_id: true },
      where: { 
        external_id: { not: null },
        payment_method: 'stripe'
      },
    })
    const existingIds = new Set(existingPaymentIds.map((p) => p.external_id))

    // Find stripe transactions that are NOT yet in payments table
    // Ordered by oldest first (ASC)
    const allStripeChargeIds = await prisma.stripe_transactions.findMany({
      select: { stripe_charge_id: true },
      orderBy: { created_at: 'asc' }, // Oldest first
    })
    
    // Filter to find missing ones
    const missingChargeIds = allStripeChargeIds
      .filter(t => !existingIds.has(t.stripe_charge_id))
      .slice(0, limit)
      .map(t => t.stripe_charge_id)
    
    if (missingChargeIds.length === 0) {
      console.log('All transactions already synced')
      const fixResults = await fixMissingData()
      result.emailsFixed = fixResults.emailsFixed
      result.countriesFixed = fixResults.countriesFixed
      return result
    }

    console.log(`Found ${missingChargeIds.length} transactions to sync`)

    // Get the actual transactions to sync - oldest first
    const stripeTransactions = await prisma.stripe_transactions.findMany({
      where: {
        stripe_charge_id: { in: missingChargeIds }
      },
      orderBy: { created_at: 'asc' }, // Oldest first
    })

    for (const txn of stripeTransactions) {
      try {
        // Check if already exists
        if (existingIds.has(txn.stripe_charge_id)) {
          continue
        }

        const payload = txn.raw_payload as any
        const billingDetails = payload?.billing_details
        const billingAddress = billingDetails?.address
        const cardDetails = payload?.payment_method_details?.card

        // Try to get customer email and name
        let customerEmail = txn.user_email || billingDetails?.email || payload?.receipt_email
        let customerName = billingDetails?.name
        
        // Try to get country
        let customerCountry = txn.user_country || billingAddress?.country
        let customerCountryCode = txn.country_code || billingAddress?.country
        
        // Fallback to card country
        if (!customerCountryCode && cardDetails?.country) {
          customerCountryCode = cardDetails.country
          customerCountry = cardDetails.country
        }

        // If missing data, fetch from Stripe customer
        const customerId = payload?.customer
        if ((!customerEmail || !customerCountryCode) && customerId && typeof customerId === 'string' && customerId.startsWith('cus_')) {
          try {
            const customer = await stripe.customers.retrieve(customerId)
            if (customer && !('deleted' in customer && customer.deleted)) {
              if (!customerEmail) customerEmail = customer.email || null
              if (!customerName) customerName = customer.name || null
              if (!customerCountryCode && customer.address?.country) {
                customerCountryCode = customer.address.country
                customerCountry = customer.address.country
              }
            }
          } catch (err: any) {
            console.log(`Could not fetch customer ${customerId}: ${err.message}`)
          }
        }

        // Determine payment type
        let paymentType = txn.type || 'charge'
        if (txn.metadata) {
          const meta = txn.metadata as any
          if (meta.type === 'token_topup' || meta.topup_type) {
            paymentType = 'token_topup'
          } else if (meta.type === 'subscription' || meta.subscription_id) {
            paymentType = 'subscription'
          }
        }

        // Get card info
        const cardBrand = cardDetails?.brand || null
        const cardLast4 = cardDetails?.last4 || null
        const paymentMethodType = payload?.payment_method_details?.type || 'card'

        // Try to find client by email if we have customer email but no client_id
        let clientId = txn.user_id
        if (!clientId && customerEmail) {
          const client = await prisma.clients.findFirst({
            where: { email: customerEmail },
            select: { id: true, name: true, country: true, country_code: true }
          })
          if (client) {
            clientId = client.id
            // Also update customer_name and country from client if missing
            if (!customerName) customerName = client.name
            if (!customerCountry) customerCountry = client.country
            if (!customerCountryCode) customerCountryCode = client.country_code
          }
        }

        // Create payment record
        await prisma.payments.create({
          data: {
            customer_name: customerName,
            customer_email: customerEmail,
            customer_country: customerCountry,
            customer_country_code: customerCountryCode,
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
          metadata: txn.metadata ?? undefined,
          raw_payload: txn.raw_payload ?? undefined,
          created_at: txn.created_at,
          },
        })

        result.imported++
        existingIds.add(txn.stripe_charge_id)
      } catch (err: any) {
        result.errors.push(`Error processing ${txn.stripe_charge_id}: ${err.message}`)
      }
    }

    // Fix missing data in existing payments
    const fixResults = await fixMissingData()
    result.emailsFixed = fixResults.emailsFixed
    result.countriesFixed = fixResults.countriesFixed
  } catch (err: any) {
    result.errors.push(`Sync error: ${err.message}`)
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

      const payload = stripeTxn.raw_payload as any
      const billingDetails = payload?.billing_details
      const billingAddress = billingDetails?.address
      const cardDetails = payload?.payment_method_details?.card

      let email = payment.customer_email
      let name = payment.customer_name
      let countryCode = payment.customer_country_code
      let country = payment.customer_country

      // Fix email if missing
      if (!email) {
        email = stripeTxn.user_email || billingDetails?.email || payload?.receipt_email
      }
      
      // Fix country if missing
      if (!countryCode) {
        countryCode = stripeTxn.country_code || billingAddress?.country || cardDetails?.country
        if (countryCode) country = countryCode
      }

      // If still missing, fetch from Stripe customer
      const customerId = payload?.customer
      if ((!email || !countryCode) && customerId && typeof customerId === 'string' && customerId.startsWith('cus_')) {
        try {
          const customer = await stripe.customers.retrieve(customerId)
          if (customer && !('deleted' in customer && customer.deleted)) {
            if (!email) email = customer.email || null
            if (!name) name = customer.name || null
            if (!countryCode && customer.address?.country) {
              countryCode = customer.address.country
              country = customer.address.country
            }
          }
        } catch {
          // Ignore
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
      const updateData: any = {}
      
      if (email && !payment.customer_email) {
        updateData.customer_email = email
      }
      if (name && !payment.customer_name) {
        updateData.customer_name = name
      }
      if (countryCode && !payment.customer_country_code) {
        updateData.customer_country_code = countryCode
        updateData.customer_country = country
      }
      if (clientId && !payment.client_id) {
        updateData.client_id = clientId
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

// Run directly if called from command line
if (require.main === module) {
  syncStripePayments(100)
    .then((result) => {
      console.log('Sync completed:')
      console.log(`  Imported: ${result.imported}`)
      console.log(`  Emails fixed: ${result.emailsFixed}`)
      console.log(`  Countries fixed: ${result.countriesFixed}`)
      if (result.errors.length > 0) {
        console.log(`  Errors: ${result.errors.length}`)
        result.errors.slice(0, 5).forEach((e) => console.log(`    - ${e}`))
      }
      process.exit(0)
    })
    .catch((err) => {
      console.error('Sync failed:', err)
      process.exit(1)
    })
}

