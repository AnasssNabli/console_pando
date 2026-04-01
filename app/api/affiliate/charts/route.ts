import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const affiliateId = auth.affiliate.id

    // Get date range from query params
    const { searchParams } = new URL(request.url)
    const rangeParam = searchParams.get('range') || '7d'
    const customStartDate = searchParams.get('startDate')
    const customEndDate = searchParams.get('endDate')
    
    const now = new Date()
    let periods: number
    let groupBy: 'day' | 'week' | 'month'
    let rangeStart: Date
    let rangeEnd: Date
    let labels: string[] = []

    if (rangeParam === 'custom' && customStartDate && customEndDate) {
      // Custom date range
      rangeStart = new Date(customStartDate)
      rangeStart.setHours(0, 0, 0, 0)
      rangeEnd = new Date(customEndDate)
      rangeEnd.setHours(23, 59, 59, 999)
      
      // Calculate number of days
      const daysDiff = Math.ceil((rangeEnd.getTime() - rangeStart.getTime()) / (24 * 60 * 60 * 1000)) + 1
      
      if (daysDiff <= 14) {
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
          labels.push(`Period ${i}`)
        }
      }
    } else {
      // Predefined ranges
      switch (rangeParam) {
        case '7d':
          periods = 7
          groupBy = 'day'
          rangeStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
          rangeEnd = now
          break
        case '30d':
          periods = 4
          groupBy = 'week'
          rangeStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
          rangeEnd = now
          break
        case '90d':
          periods = 3
          groupBy = 'month'
          rangeStart = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
          rangeEnd = now
          break
        default:
          periods = 7
          groupBy = 'day'
          rangeStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
          rangeEnd = now
      }
    }

    // Initialize arrays
    const visitors = new Array(periods).fill(0)
    const uniqueVisitorsSet: Set<string>[] = Array.from({ length: periods }, () => new Set())
    const installs = new Array(periods).fill(0)
    const activePlans = new Array(periods).fill(0)

    // Fetch clicks for visitors
    const clicks = await prisma.clicks.findMany({
      where: {
        affiliateId,
        timestamp: { gte: rangeStart }
      },
      select: {
        timestamp: true,
        ipAddress: true
      }
    })

    // Fetch conversions
    const conversions = await prisma.conversions.findMany({
      where: {
        affiliateId,
        timestamp: { gte: rangeStart }
      },
      select: {
        timestamp: true,
        type: true
      }
    })

    // Process clicks
    clicks.forEach(click => {
      const periodIndex = getPeriodIndex(click.timestamp, rangeStart, groupBy, periods)
      if (periodIndex >= 0 && periodIndex < periods) {
        visitors[periodIndex]++
        if (click.ipAddress) {
          uniqueVisitorsSet[periodIndex].add(click.ipAddress)
        }
      }
    })

    // Process conversions
    conversions.forEach(conversion => {
      const periodIndex = getPeriodIndex(conversion.timestamp, rangeStart, groupBy, periods)
      if (periodIndex >= 0 && periodIndex < periods) {
        if (conversion.type === 'install') {
          installs[periodIndex]++
        } else if (conversion.type === 'active_plan') {
          activePlans[periodIndex]++
        }
      }
    })

    // Convert unique visitors sets to counts
    const uniqueVisitors = uniqueVisitorsSet.map(set => set.size)

    return NextResponse.json({
      success: true,
      visitors,
      uniqueVisitors,
      installs,
      activePlans,
      labels: labels.length > 0 ? labels : undefined
    })

  } catch (error) {
    console.error('Charts API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Helper function to determine which period a timestamp belongs to
function getPeriodIndex(
  timestamp: Date,
  rangeStart: Date,
  groupBy: 'day' | 'week' | 'month',
  periods: number
): number {
  const diffMs = new Date(timestamp).getTime() - rangeStart.getTime()
  
  if (groupBy === 'day') {
    const days = Math.floor(diffMs / (24 * 60 * 60 * 1000))
    return Math.min(days, periods - 1)
  } else if (groupBy === 'week') {
    const weeks = Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000))
    return Math.min(weeks, periods - 1)
  } else { // month
    const months = Math.floor(diffMs / (30 * 24 * 60 * 60 * 1000))
    return Math.min(months, periods - 1)
  }
}

