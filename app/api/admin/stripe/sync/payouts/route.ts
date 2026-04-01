import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'
import { getStripeClient } from '@/lib/stripe'
import { prisma } from '@/lib/prisma'
import { randomUUID } from 'crypto'

// Fixed USD conversion rates (matching transactions logic)
const CONVERSION_RATES: Record<string, number> = {
  thb: 0.032,  // Thai Baht to USD
  gbp: 1.35,   // British Pounds to USD
  eur: 1.10,   // Euro to USD
  usd: 1.0     // USD to USD (no conversion)
}

function convertToUsd(amount: number, currency: string): number {
  const rate = CONVERSION_RATES[currency.toLowerCase()] || 1.0
  return parseFloat((amount * rate).toFixed(2))
}

export async function POST(request: NextRequest) {
  try {
    // Require staff authentication
    const { error, staff } = await requireStaff(request)
    if (error) return error

    const body = await request.json().catch(() => ({}))
    const { startDate, endDate } = body

    console.log('[Sync Payouts] Starting sync...')
    
    let stripe
    try {
      stripe = getStripeClient()
      console.log('[Sync Payouts] Stripe client initialized')
    } catch (err: any) {
      console.error('[Sync Payouts] Failed to initialize Stripe client:', err.message)
      return NextResponse.json(
        {
          success: false,
          error: `Stripe client error: ${err.message}`
        },
        { status: 500 }
      )
    }

    let totalFetched = 0
    let newRecords = 0
    let updatedRecords = 0
    let errors = 0

    // Build date filter for Stripe API - don't filter by date to get ALL payouts including pending
    const listParams: any = {
      limit: 100, // Stripe max is 100 per page
    }

    // Only apply date filters if explicitly provided
    if (startDate) {
      listParams.created = { gte: Math.floor(new Date(startDate).getTime() / 1000) }
    }
    if (endDate) {
      if (!listParams.created) listParams.created = {}
      listParams.created.lte = Math.floor(new Date(endDate).getTime() / 1000)
    }

    // Fetch all payouts with pagination (includes pending, in_transit, and paid)
    let hasMore = true
    let startingAfter: string | undefined = undefined

    while (hasMore) {
      const params = { ...listParams }
      if (startingAfter) {
        params.starting_after = startingAfter
      }

      const payouts = await stripe.payouts.list(params)
      
      // Log details about each payout status
      const statusCounts: Record<string, number> = {}
      payouts.data.forEach(p => {
        statusCounts[p.status] = (statusCounts[p.status] || 0) + 1
      })
      console.log(`[Sync Payouts] Fetched ${payouts.data.length} payouts (has_more: ${payouts.has_more})`)
      console.log(`[Sync Payouts] Status breakdown:`, statusCounts)

      for (const payout of payouts.data) {
        try {
          totalFetched++

          // Calculate amounts (Stripe amounts are in cents)
          const amount = payout.amount / 100
          // Stripe Payout object doesn't have a 'fee' property - fees are typically 0 for payouts
          const fees = 0
          const net = amount - fees // Net is amount minus fees
          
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
            // Only update if there are changes (especially status)
            if (existing.status !== payout.status || 
                existing.arrival_date.getTime() !== payoutData.arrival_date.getTime()) {
              console.log(`[Sync Payouts] Updating ${payout.id}: ${existing.status} -> ${payout.status}`)
            await prisma.stripe_payouts.update({
              where: { id: existing.id },
              data: payoutData
            })
            updatedRecords++
            }
          } else {
            await prisma.stripe_payouts.create({
              data: {
                ...payoutData,
                id: randomUUID(), // Generate UUID for new records
              }
            })
            newRecords++
          }
        } catch (err) {
          console.error(`Error processing payout ${payout.id}:`, err)
          errors++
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
      if (totalFetched > 10000) {
        console.warn('Reached maximum sync limit (10000 records)')
        break
      }
    }

    // Also fetch the Stripe balance to get upcoming scheduled amount
    let upcomingAmount = 0
    let upcomingCurrency = 'usd'
    try {
      const balance = await stripe.balance.retrieve()
      console.log('[Sync Payouts] Balance retrieved:', JSON.stringify(balance, null, 2))
      
      // Get pending balance (money that will be available soon)
      if (balance.pending && balance.pending.length > 0) {
        for (const pending of balance.pending) {
          const pendingAmount = pending.amount / 100
          const pendingUsd = convertToUsd(pendingAmount, pending.currency)
          upcomingAmount += pendingUsd
          upcomingCurrency = pending.currency
        }
      }
      
      // Also check available balance that hasn't been paid out yet
      if (balance.available && balance.available.length > 0) {
        for (const available of balance.available) {
          const availableAmount = available.amount / 100
          const availableUsd = convertToUsd(availableAmount, available.currency)
          upcomingAmount += availableUsd
        }
      }
    } catch (err) {
      console.error('[Sync Payouts] Failed to retrieve balance:', err)
    }

    console.log(`[Sync Payouts] Completed: ${totalFetched} fetched, ${newRecords} new, ${updatedRecords} updated, ${errors} errors`)
    console.log(`[Sync Payouts] Upcoming balance: $${upcomingAmount.toFixed(2)} USD`)

    return NextResponse.json({
      success: true,
      statistics: {
        totalFetched,
        newRecords,
        updatedRecords,
        errors,
        upcomingBalance: upcomingAmount
      }
    })

  } catch (error) {
    console.error('[Sync Payouts] Error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    console.error('[Sync Payouts] Error details:', {
      message: errorMessage,
      stack: error instanceof Error ? error.stack : undefined
    })
    return NextResponse.json(
      {
        success: false,
        error: errorMessage
      },
      { status: 500 }
    )
  }
}
