import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'
import { getStripeClient } from '@/lib/stripe'
import { syncStripeTransactions } from '@/lib/stripeSync'

export async function POST(request: NextRequest) {
  try {
    // Require staff authentication
    const { error, staff } = await requireStaff(request)
    if (error) return error

    const body = await request.json().catch(() => ({}))
    const { startDate, endDate } = body

    const stripe = getStripeClient()

    // Use the shared sync function - always fetches last 24 hours
    const result = await syncStripeTransactions({
      stripe,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      maxCharges: 200,
      maxRefunds: 100,
      alwaysFetchLast24Hours: true,
    })

    const wasLimited = result.chargesProcessed >= 200 || result.refundsProcessed >= 100

    console.log(`[Sync Transactions] Completed: ${result.chargesProcessed} charges, ${result.refundsProcessed} refunds (${result.totalNew} new, ${result.totalUpdated} updated, ${result.totalErrors} errors)${wasLimited ? ` (limited)` : ''}`)

    return NextResponse.json({
      success: true,
      statistics: {
        totalFetched: result.totalProcessed,
        chargesFetched: result.chargesProcessed,
        refundsFetched: result.refundsProcessed,
        newRecords: result.totalNew,
        updatedRecords: result.totalUpdated,
        errors: result.totalErrors,
        limited: wasLimited
      }
    })

  } catch (error) {
    console.error('Stripe sync error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      },
      { status: 500 }
    )
  }
}
