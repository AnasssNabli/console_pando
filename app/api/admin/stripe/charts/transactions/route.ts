import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// Helper function to determine which period a timestamp belongs to
function getPeriodIndex(
  timestamp: Date,
  rangeStart: Date,
  groupBy: 'hour' | 'day' | 'week' | 'month',
  periods: number
): number {
  const diffMs = new Date(timestamp).getTime() - rangeStart.getTime()
  
  if (groupBy === 'hour') {
    const hours = Math.floor(diffMs / (60 * 60 * 1000))
    return Math.min(Math.max(hours, 0), periods - 1)
  } else if (groupBy === 'day') {
    const days = Math.floor(diffMs / (24 * 60 * 60 * 1000))
    return Math.min(Math.max(days, 0), periods - 1)
  } else if (groupBy === 'week') {
    const weeks = Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000))
    return Math.min(Math.max(weeks, 0), periods - 1)
  } else { // month
    const months = Math.floor(diffMs / (30 * 24 * 60 * 60 * 1000))
    return Math.min(Math.max(months, 0), periods - 1)
  }
}

export async function GET(request: NextRequest) {
  try {
    // Require staff authentication
    const { error, staff } = await requireStaff(request)
    if (error) return error

    // Get date range from query params
    const { searchParams } = new URL(request.url)
    const rangeParam = searchParams.get('range') || '7d'
    const customStartDate = searchParams.get('startDate')
    const customEndDate = searchParams.get('endDate')
    
    const now = new Date()
    let periods: number
    let groupBy: 'hour' | 'day' | 'week' | 'month'
    let rangeStart: Date
    let rangeEnd: Date
    let labels: string[] = []

    // Calculate date range based on the filter value (matching transactions API logic)
    let dateFrom: Date | null = null
    let dateTo: Date | null = null
    
    switch (rangeParam) {
      case 'today':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        dateTo = now
        break
      case 'yesterday':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        break
      case '24h':
        dateFrom = new Date(now.getTime() - 24 * 60 * 60 * 1000)
        dateTo = now
        break
      case 'this_week':
        const dayOfWeek = now.getDay()
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday)
        dateTo = now
        break
      case 'last_week':
        const lastWeekDay = now.getDay()
        const diffToLastMonday = (lastWeekDay === 0 ? 6 : lastWeekDay - 1) + 7
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToLastMonday)
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (lastWeekDay === 0 ? 6 : lastWeekDay - 1))
        break
      case '7d':
        dateFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        dateTo = now
        break
      case '30d':
        dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        dateTo = now
        break
      case 'custom':
        if (customStartDate) {
          dateFrom = new Date(customStartDate)
          dateFrom.setHours(0, 0, 0, 0)
        }
        if (customEndDate) {
          dateTo = new Date(customEndDate)
          dateTo.setHours(23, 59, 59, 999)
        }
        break
      case 'all':
        dateFrom = null
        dateTo = null
        break
      default:
        dateFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        dateTo = now
    }

    // Set default end date if not specified
    if (dateFrom && !dateTo) {
      dateTo = now
    }

    // For 'all', use a large range (e.g., last year)
    if (!dateFrom && !dateTo) {
      dateFrom = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000)
      dateTo = now
    }

    rangeStart = dateFrom!
    rangeEnd = dateTo!
    
    // Calculate number of hours
    const hoursDiff = (rangeEnd.getTime() - rangeStart.getTime()) / (60 * 60 * 1000)
    // Calculate number of days (without the +1)
    const daysDiff = (rangeEnd.getTime() - rangeStart.getTime()) / (24 * 60 * 60 * 1000)
    
    // Determine grouping and periods based on date range
    // Show hours if: today, yesterday, 24h, or custom range with 1 day or less
    if (rangeParam === 'today' || rangeParam === 'yesterday' || rangeParam === '24h' || 
        (rangeParam === 'custom' && daysDiff <= 1.5) || daysDiff <= 1.5) {
      // Single day - show hourly data
      // Align to start of first hour
      const startHour = new Date(rangeStart)
      startHour.setMinutes(0, 0, 0)
      const endHour = new Date(rangeEnd)
      endHour.setMinutes(59, 59, 999) // Include the current hour
      
      // Calculate periods (number of hours)
      periods = Math.ceil((endHour.getTime() - startHour.getTime()) / (60 * 60 * 1000))
      if (periods < 1) periods = 1
      if (periods > 24) periods = 24 // Cap at 24 hours
      
      rangeStart = startHour
      rangeEnd = endHour
      
      groupBy = 'hour'
      // Generate hour labels
      for (let i = 0; i < periods; i++) {
        const hourDate = new Date(rangeStart)
        hourDate.setHours(rangeStart.getHours() + i)
        labels.push(hourDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }))
      }
    } else if (daysDiff <= 14.5) {
      // Show daily data
      periods = daysDiff
      groupBy = 'day'
      // Generate date labels
      for (let i = 0; i < periods; i++) {
        const date = new Date(rangeStart)
        date.setDate(date.getDate() + i)
        labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
      }
    } else if (daysDiff <= 60) {
      // Show weekly data
      periods = Math.ceil(daysDiff / 7)
      groupBy = 'week'
      for (let i = 1; i <= periods; i++) {
        labels.push(`Week ${i}`)
      }
    } else {
      // Show monthly data
      periods = Math.ceil(daysDiff / 30)
      groupBy = 'month'
      for (let i = 1; i <= periods; i++) {
        labels.push(`Month ${i}`)
      }
    }

    // Initialize arrays
    const revenue = new Array(periods).fill(0)
    const fees = new Array(periods).fill(0)
    const net = new Array(periods).fill(0)

    // Fetch transactions in the date range
    const transactions = await prisma.stripe_transactions.findMany({
      where: {
        created_at: {
          gte: rangeStart,
          lte: rangeEnd
        },
        status: 'succeeded' // Only include successful transactions
      },
      select: {
        created_at: true,
        amount_usd: true,
        fee_usd: true,
        net_amount_usd: true
      }
    })

    // Process transactions
    transactions.forEach(transaction => {
      const periodIndex = getPeriodIndex(transaction.created_at, rangeStart, groupBy, periods)
      if (periodIndex >= 0 && periodIndex < periods) {
        revenue[periodIndex] += transaction.amount_usd || 0
        fees[periodIndex] += transaction.fee_usd || 0
        net[periodIndex] += transaction.net_amount_usd || 0
      }
    })

    // Round to 2 decimal places
    const revenueRounded = revenue.map(v => parseFloat(v.toFixed(2)))
    const feesRounded = fees.map(v => parseFloat(v.toFixed(2)))
    const netRounded = net.map(v => parseFloat(v.toFixed(2)))

    return NextResponse.json({
      success: true,
      labels,
      datasets: {
        revenue: revenueRounded,
        fees: feesRounded,
        net: netRounded
      }
    })

  } catch (error) {
    console.error('Chart data error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      },
      { status: 500 }
    )
  }
}

