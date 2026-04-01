import { PrismaClient } from '@prisma/client'
import * as fs from 'fs'
import * as path from 'path'

const prisma = new PrismaClient()

async function main() {
  console.log('🚀 Starting Stripe transactions seed...')

  // Read the JSON file
  const jsonPath = path.join(process.cwd(), 'strip_transactions.json')
  
  if (!fs.existsSync(jsonPath)) {
    console.error('❌ Error: strip_transactions.json not found in project root')
    process.exit(1)
  }

  console.log('📖 Reading strip_transactions.json...')
  const rawData = fs.readFileSync(jsonPath, 'utf-8')
  const transactions = JSON.parse(rawData)

  console.log(`📊 Found ${transactions.length} transactions to import`)

  // Delete existing transactions
  console.log('🗑️  Clearing existing transactions...')
  await prisma.stripe_transactions.deleteMany({})

  // Insert transactions in batches
  const BATCH_SIZE = 100
  let imported = 0

  for (let i = 0; i < transactions.length; i += BATCH_SIZE) {
    const batch = transactions.slice(i, i + BATCH_SIZE)
    
    const validTransactions = batch.filter((t: any) => {
      // Only include transactions with required fields
      return t.stripe_charge_id && 
             t.stripe_payment_intent && 
             t.stripe_customer_id &&
             t.status &&
             t.type &&
             t.payment_method_type
    })

    if (validTransactions.length > 0) {
      await prisma.stripe_transactions.createMany({
        data: validTransactions.map((t: any) => ({
          stripeChargeId: t.stripe_charge_id,
          stripePaymentIntent: t.stripe_payment_intent,
          stripeCustomerId: t.stripe_customer_id,
          stripeInvoiceId: t.stripe_invoice_id || null,
          stripeBalanceTxId: t.stripe_balance_tx_id || null,
          userId: t.userId || null,
          amount: t.amount || 0,
          fee: t.fee || 0,
          netAmount: t.net_amount || 0,
          amountRefunded: t.amount_refunded || 0,
          currency: t.currency || 'USD',
          feeCurrency: t.fee_currency || 'USD',
          amountUsd: t.amount_usd || 0,
          feeUsd: t.fee_usd || 0,
          netAmountUsd: t.net_amount_usd || 0,
          status: t.status,
          type: t.type,
          description: t.description || null,
          paymentMethodType: t.payment_method_type,
          receiptUrl: t.receipt_url || null,
          stripeAccountVersion: t.stripe_account_version || 'v1',
          metadata: t.metadata || {},
          rawPayload: t.raw_payload || {},
        })),
        skipDuplicates: true,
      })
    }

    const skipped = batch.length - validTransactions.length
    if (skipped > 0) {
      console.log(`   ⚠️  Skipped ${skipped} transactions with missing required fields`)
    }

    imported += validTransactions.length
    console.log(`✅ Imported ${imported} transactions...`)
  }

  console.log('✨ Seed completed successfully!')
  console.log(`📊 Total transactions imported: ${imported}`)

  // Show some stats
  const stats = await prisma.stripe_transactions.groupBy({
    by: ['status'],
    _count: true,
  })

  console.log('\n📈 Transactions by status:')
  stats.forEach((stat) => {
    console.log(`   ${stat.status}: ${stat._count}`)
  })
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

