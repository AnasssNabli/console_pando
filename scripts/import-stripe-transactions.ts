/**
 * Stripe Batch Import Script
 * 
 * Imports Stripe transactions using the shared sync function.
 * Uses cursor-based pagination with cursor stored in a JSON file.
 * Designed to run via cron every 5 minutes.
 * 
 * Usage: npx tsx scripts/import-stripe-transactions.ts
 */

import * as fs from 'fs'
import * as path from 'path'
import { syncStripeTransactions } from '../lib/stripeSync'
import { getStripeClient } from '../lib/stripe'

// Cursor storage file path
const CURSOR_FILE = path.join(__dirname, '.stripe-import-cursor.json')


async function main() {
  console.log('='.repeat(60))
  console.log('[Stripe Import] Starting batch import...')
  console.log('[Stripe Import] Using shared sync function (last 24 hours + historical)')

  try {
    const stripe = getStripeClient()

    // Use the shared sync function - always fetches last 24 hours
    const result = await syncStripeTransactions({
      stripe,
      maxCharges: 100,
      maxRefunds: 100,
      alwaysFetchLast24Hours: true,
    })

    console.log(`[Import] Processed: ${result.totalProcessed}`)
    console.log(`[Import] New records: ${result.totalNew}`)
    console.log(`[Import] Updated records: ${result.totalUpdated}`)
    console.log(`[Import] Errors: ${result.totalErrors}`)
    console.log(`[Import] Charges: ${result.chargesProcessed} (${result.chargesNew} new, ${result.chargesUpdated} updated)`)
    console.log(`[Import] Refunds: ${result.refundsProcessed} (${result.refundsNew} new, ${result.refundsUpdated} updated)`)
    console.log('='.repeat(60))
  } catch (err) {
    console.error('[Import] Fatal error:', err)
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('[Import] Fatal error:', err)
  process.exit(1)
})

