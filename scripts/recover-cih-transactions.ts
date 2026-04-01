/**
 * Recover CIH Bank transactions from activity logs
 * This script finds CIH Bank transactions in activity_logs and recreates them in the payments table
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function recoverCIHTransactions() {
  console.log('='.repeat(60))
  console.log('[Recover CIH] Starting recovery from activity logs...')
  console.log('')

  try {
    // Find ALL CIH Bank transactions (search last 14 days to be safe)
    const logs = await prisma.activity_logs.findMany({
      where: {
        action: {
          in: ['create_subscription', 'topup_tokens_platform']
        },
        created_at: {
          gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) // Last 14 days
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    })

    // Filter logs where paymentMethod === 'cih_bank' and amount is around 5.20
    const cihLogs = logs.filter(log => {
      const details = log.details as any
      const paymentMethod = details?.paymentMethod || details?.payment_method
      const amount = parseFloat(details?.paymentAmount || details?.payment_amount || 0)
      return paymentMethod === 'cih_bank' && Math.abs(amount - 5.20) < 0.01
    })

    console.log(`Found ${cihLogs.length} CIH Bank transactions in activity logs`)
    console.log('')

    let recovered = 0
    let skipped = 0
    let errors = 0

    for (const log of cihLogs) {
      try {
        const metadata = log.details as any
        const amount = parseFloat(metadata?.paymentAmount || metadata?.payment_amount || 0)
        const clientEmail = metadata?.clientEmail || metadata?.client_email || null
        const clientId = metadata?.clientId || metadata?.client_id || null
        const organizationId = metadata?.organizationId || null

        // Check if payment already exists
        const existing = await prisma.payments.findFirst({
          where: {
            customer_email: clientEmail,
            payment_method: 'cih_bank',
            amount_usd: {
              gte: amount - 0.01,
              lte: amount + 0.01
            },
            created_at: {
              gte: new Date(log.created_at.getTime() - 5 * 60 * 1000), // 5 minutes before
              lte: new Date(log.created_at.getTime() + 5 * 60 * 1000)   // 5 minutes after
            }
          }
        })

        if (existing) {
          console.log(`[Skip] Payment already exists: ${clientEmail} - $${amount} on ${log.created_at.toISOString()}`)
          skipped++
          continue
        }

        // Get client info if clientId exists
        let clientName = null
        let clientCountry = null
        let clientCountryCode = null

        if (clientId) {
          const client = await prisma.clients.findUnique({
            where: { id: clientId },
            select: {
              name: true,
              country: true,
              country_code: true
            }
          })

          if (client) {
            clientName = client.name
            clientCountry = client.country
            clientCountryCode = client.country_code
          }
        }

        // Determine type and description
        let type = 'subscription'
        let description = 'CIH Bank payment'

        if (log.action === 'create_subscription') {
          type = 'subscription'
          const planType = metadata?.planType || 'unknown'
          const billingCycle = metadata?.billingCycle || 'monthly'
          description = `${planType} plan subscription (${billingCycle})`
        } else if (log.action === 'topup_tokens_platform') {
          type = 'token_topup'
          const tokensAdded = metadata?.tokensAdded || 0
          description = `Token topup - ${tokensAdded} tokens`
        }

        // Create payment record
        await prisma.payments.create({
          data: {
            customer_name: clientName,
            customer_email: clientEmail,
            customer_country: clientCountry,
            customer_country_code: clientCountryCode,
            amount: amount,
            amount_usd: amount,
            fee: 0,
            fee_usd: 0,
            net_amount: amount,
            net_amount_usd: amount,
            currency: 'USD',
            payment_method: 'cih_bank',
            payment_type: 'manual',
            status: 'succeeded',
            type: type,
            description: description,
            organization_id: organizationId ? parseInt(organizationId.toString()) : null,
            client_id: clientId,
            metadata: {
              recoveredFrom: 'activity_logs',
              activityLogId: log.id,
              staffId: log.staff_id,
              staffName: log.staff_name,
              staffEmail: log.staff_email,
              originalAction: log.action,
              ...metadata
            },
            created_at: log.created_at
          }
        })

        console.log(`[Recovered] ${clientEmail} - $${amount} (${type}) on ${log.created_at.toISOString()}`)
        recovered++

      } catch (err) {
        console.error(`[Error] Processing log ${log.id}:`, err)
        errors++
      }
    }

    console.log('')
    console.log('='.repeat(60))
    console.log(`[Recover CIH] Completed:`)
    console.log(`  Recovered: ${recovered}`)
    console.log(`  Skipped: ${skipped}`)
    console.log(`  Errors: ${errors}`)
    console.log('='.repeat(60))

  } catch (err) {
    console.error('[Recover CIH] Fatal error:', err)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

recoverCIHTransactions().catch((err) => {
  console.error('[Recover CIH] Fatal error:', err)
  process.exit(1)
})

