/**
 * Sync Stripe payouts to database
 * Run via cron job or manually via API
 */

import { PrismaClient } from '@prisma/client'
import Stripe from 'stripe'

const prisma = new PrismaClient()
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '')

// Fixed USD conversion rates
const CONVERSION_RATES: Record<string, number> = {
  thb: 0.032,
  gbp: 1.35,
  eur: 1.10,
  usd: 1.0
}

function convertToUsd(amount: number, currency: string): number {
  const rate = CONVERSION_RATES[currency.toLowerCase()] || 1.0
  return parseFloat((amount * rate).toFixed(2))
}

interface SyncResult {
  totalFetched: number
  newRecords: number
  updatedRecords: number
  errors: number
  balancePending: number
  balanceAvailable: number
}

export async function syncStripePayouts(): Promise<SyncResult> {
  const result: SyncResult = {
    totalFetched: 0,
    newRecords: 0,
    updatedRecords: 0,
    errors: 0,
    balancePending: 0,
    balanceAvailable: 0
  }

  try {
    console.log('[Sync Payouts] Starting sync...')

    // Fetch all payouts with pagination
    let hasMore = true
    let startingAfter: string | undefined = undefined

    while (hasMore) {
      const params: Stripe.PayoutListParams = {
        limit: 100
      }
      if (startingAfter) {
        params.starting_after = startingAfter
      }

      const payouts = await stripe.payouts.list(params)
      
      // Log status breakdown
      const statusCounts: Record<string, number> = {}
      payouts.data.forEach(p => {
        statusCounts[p.status] = (statusCounts[p.status] || 0) + 1
      })
      console.log(`[Sync Payouts] Fetched ${payouts.data.length} payouts:`, statusCounts)

      for (const payout of payouts.data) {
        try {
          result.totalFetched++

          // Calculate amounts (Stripe amounts are in cents)
          const amount = payout.amount / 100
          const fees = 0 // Payouts typically have no fees
          const net = amount - fees
          
          // Convert to USD
          const currency = payout.currency.toLowerCase()
          const amountUsd = convertToUsd(amount, currency)
          const feesUsd = convertToUsd(fees, currency)
          const netUsd = convertToUsd(net, currency)

          // Check if payout exists
          const existing = await prisma.stripe_payouts.findUnique({
            where: { stripe_payout_id: payout.id }
          })

          const now = new Date()
          const payoutData = {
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
          }

          if (existing) {
            // Update if status changed or other fields need updating
            if (existing.status !== payout.status || 
                existing.arrival_date.getTime() !== payoutData.arrival_date.getTime()) {
              await prisma.stripe_payouts.update({
                where: { id: existing.id },
                data: payoutData
              })
              result.updatedRecords++
              console.log(`[Sync Payouts] Updated ${payout.id}: ${existing.status} -> ${payout.status}`)
            }
          } else {
            await prisma.stripe_payouts.create({
              data: {
                ...payoutData,
                id: crypto.randomUUID(),
              }
            })
            result.newRecords++
            console.log(`[Sync Payouts] Created new payout: ${payout.id} (${payout.status})`)
          }
        } catch (err) {
          console.error(`[Sync Payouts] Error processing payout ${payout.id}:`, err)
          result.errors++
        }
      }

      // Check if there are more pages
      hasMore = payouts.has_more
      if (payouts.data.length > 0) {
        startingAfter = payouts.data[payouts.data.length - 1].id
      } else {
        hasMore = false
      }

      // Prevent infinite loops
      if (result.totalFetched > 10000) {
        console.warn('[Sync Payouts] Reached maximum sync limit')
        break
      }
    }

    // Fetch balance info
    try {
      const balance = await stripe.balance.retrieve()
      
      if (balance.pending && balance.pending.length > 0) {
        for (const pending of balance.pending) {
          result.balancePending += convertToUsd(pending.amount / 100, pending.currency)
        }
      }
      
      if (balance.available && balance.available.length > 0) {
        for (const available of balance.available) {
          result.balanceAvailable += convertToUsd(available.amount / 100, available.currency)
        }
      }
      
      console.log(`[Sync Payouts] Balance - Pending: $${result.balancePending.toFixed(2)}, Available: $${result.balanceAvailable.toFixed(2)}`)
    } catch (err) {
      console.error('[Sync Payouts] Failed to retrieve balance:', err)
    }

    console.log(`[Sync Payouts] Completed: ${result.totalFetched} fetched, ${result.newRecords} new, ${result.updatedRecords} updated, ${result.errors} errors`)

  } catch (err) {
    console.error('[Sync Payouts] Error:', err)
    result.errors++
  }

  return result
}

// Run directly if called from command line
if (require.main === module) {
  syncStripePayouts()
    .then((result) => {
      console.log('\n=== Sync Summary ===')
      console.log(`  Total fetched: ${result.totalFetched}`)
      console.log(`  New records: ${result.newRecords}`)
      console.log(`  Updated records: ${result.updatedRecords}`)
      console.log(`  Errors: ${result.errors}`)
      console.log(`  Balance pending: $${result.balancePending.toFixed(2)}`)
      console.log(`  Balance available: $${result.balanceAvailable.toFixed(2)}`)
      process.exit(0)
    })
    .catch((err) => {
      console.error('Sync failed:', err)
      process.exit(1)
    })
    .finally(() => {
      prisma.$disconnect()
    })
}

