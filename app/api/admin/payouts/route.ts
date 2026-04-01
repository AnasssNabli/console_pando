import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'
import { getStripeClient } from '@/lib/stripe'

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

export async function GET(request: Request) {
  try {
    // Require staff authentication
    const { error, staff } = await requireStaff(request)
    if (error) return error

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const statusFilter = searchParams.get('status')

    // Build where clause
    const where: any = {}
    if (statusFilter && statusFilter !== 'all') {
      if (statusFilter === 'upcoming') {
        // Upcoming: pending or in_transit status with arrival_date in the future
        where.OR = [
          { status: 'pending', arrival_date: { gt: new Date() } },
          { status: 'in_transit', arrival_date: { gt: new Date() } }
        ]
      } else {
      where.status = statusFilter
    }
    }

    // Calculate skip for pagination
    const skip = (page - 1) * limit

    // Fetch payouts with pagination
    const [payouts, totalCount] = await Promise.all([
      prisma.stripe_payouts.findMany({
        where,
        orderBy: {
          arrival_date: 'desc'
        },
        skip,
        take: limit,
      }),
      prisma.stripe_payouts.count({ where })
    ])

    // Transform to camelCase for frontend
    const payoutsFormatted = payouts.map((payout) => {
      return {
        id: payout.id,
        stripePayoutId: payout.stripe_payout_id,
        amount: payout.amount,
        fees: payout.fees,
        net: payout.net,
        currency: payout.currency,
        amountUsd: payout.amount_usd,
        feesUsd: payout.fees_usd,
        netUsd: payout.net_usd,
        arrivalDate: payout.arrival_date.toISOString(),
        status: payout.status,
        description: payout.description,
        metadata: payout.metadata,
        createdAt: payout.created_at.toISOString(),
        updatedAt: payout.updated_at.toISOString(),
      }
      })

    // Get summary stats from database with counts
    const now = new Date()
    const [
      totalPayoutsAgg, 
      pendingPayoutsAgg, 
      paidPayoutsAgg, 
      inTransitPayoutsAgg,
      upcomingDbPayouts,
      totalPayoutsCount,
      pendingCount,
      paidCount,
      inTransitCount
    ] = await Promise.all([
      prisma.stripe_payouts.aggregate({
        _sum: { net_usd: true }
      }),
      prisma.stripe_payouts.aggregate({
        _sum: { net_usd: true },
        where: { status: 'pending' }
      }),
      prisma.stripe_payouts.aggregate({
        _sum: { net_usd: true },
        where: { status: 'paid' }
      }),
      prisma.stripe_payouts.aggregate({
        _sum: { net_usd: true },
        where: { status: 'in_transit' }
      }),
      prisma.stripe_payouts.aggregate({
        _sum: { net_usd: true },
        where: {
          OR: [
            { status: 'pending', arrival_date: { gt: now } },
            { status: 'in_transit', arrival_date: { gt: now } }
          ]
        }
      }),
      prisma.stripe_payouts.count(),
      prisma.stripe_payouts.count({ where: { status: 'pending' } }),
      prisma.stripe_payouts.count({ where: { status: 'paid' } }),
      prisma.stripe_payouts.count({ where: { status: 'in_transit' } })
    ])

    // Fetch live Stripe balance for upcoming payouts
    let upcomingFromBalance = 0
    let balanceDetails: Array<{ amount: number; amountUsd: number; currency: string; type: string }> = []
    
    try {
      const stripe = getStripeClient()
      const balance = await stripe.balance.retrieve()
      
      // Add pending balance (money from recent charges not yet available)
      if (balance.pending && balance.pending.length > 0) {
        for (const pending of balance.pending) {
          const pendingAmount = pending.amount / 100
          const pendingUsd = convertToUsd(pendingAmount, pending.currency)
          upcomingFromBalance += pendingUsd
          if (pendingAmount > 0) {
            balanceDetails.push({
              amount: pendingAmount,
              amountUsd: pendingUsd,
              currency: pending.currency,
              type: 'pending'
            })
          }
        }
      }
      
      // Add available balance (money available but not yet paid out)
      if (balance.available && balance.available.length > 0) {
        for (const available of balance.available) {
          const availableAmount = available.amount / 100
          const availableUsd = convertToUsd(availableAmount, available.currency)
          upcomingFromBalance += availableUsd
          if (availableAmount > 0) {
            balanceDetails.push({
              amount: availableAmount,
              amountUsd: availableUsd,
              currency: available.currency,
              type: 'available'
            })
          }
        }
      }
    } catch (err) {
      console.error('Failed to retrieve Stripe balance:', err)
      // Fall back to database value if Stripe call fails
    }

    // Use the larger of DB upcoming or live balance
    const upcomingPayoutsAmount = Math.max(upcomingDbPayouts._sum.net_usd || 0, upcomingFromBalance)

    // Get unique values for filters
    const statuses = await prisma.stripe_payouts.findMany({
        select: { status: true },
        distinct: ['status'],
    })

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      payouts: payoutsFormatted,
      summary: {
        totalPayouts: paidPayoutsAgg._sum.net_usd || 0, // Only paid payouts for "Total Paid Out"
        pendingPayouts: pendingPayoutsAgg._sum.net_usd || 0,
        paidPayouts: paidPayoutsAgg._sum.net_usd || 0,
        inTransitPayouts: inTransitPayoutsAgg._sum.net_usd || 0,
        upcomingPayouts: upcomingPayoutsAmount,
        // Counts for cards
        totalCount: totalPayoutsCount,
        pendingCount,
        paidCount,
        inTransitCount
      },
      balanceDetails, // Include balance breakdown for upcoming payouts display
      filters: {
        statuses: statuses.map(s => s.status)
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasMore: page < totalPages,
      }
    })
  } catch (error) {
    console.error('Error fetching payouts:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
