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
    
    // Get date ranges
    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    
    // Calculate range start based on selected range
    let rangeStart = new Date()
    let compareStart = new Date()
    let compareEnd = new Date()
    
    if (rangeParam === 'custom' && customStartDate && customEndDate) {
      // Custom date range
      rangeStart = new Date(customStartDate)
      rangeStart.setHours(0, 0, 0, 0)
      
      const rangeEnd = new Date(customEndDate)
      rangeEnd.setHours(23, 59, 59, 999)
      
      // Calculate comparison period (same duration before the selected range)
      const rangeDuration = rangeEnd.getTime() - rangeStart.getTime()
      compareEnd = new Date(rangeStart.getTime())
      compareStart = new Date(rangeStart.getTime() - rangeDuration)
    } else {
      // Predefined ranges
      switch (rangeParam) {
        case '7d':
          rangeStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
          compareStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)
          compareEnd = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
          break
        case '30d':
          rangeStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
          compareStart = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000)
          compareEnd = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
          break
        case '90d':
          rangeStart = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
          compareStart = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000)
          compareEnd = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
          break
        default:
          rangeStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
          compareStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)
          compareEnd = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      }
    }
    
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0)

    // Total clicks (visitors) in selected range
    const totalClicks = await prisma.clicks.count({
      where: { 
        affiliateId,
        timestamp: { gte: rangeStart }
      }
    })

    // Unique visitors (distinct IPs) in selected range
    const uniqueVisitors = await prisma.clicks.groupBy({
      by: ['ipAddress'],
      where: { 
        affiliateId,
        ipAddress: { not: null },
        timestamp: { gte: rangeStart }
      }
    })

    // Clicks in comparison period
    const clicksCompare = await prisma.clicks.count({
      where: {
        affiliateId,
        timestamp: {
          gte: compareStart,
          lt: compareEnd
        }
      }
    })

    // Clicks this month (for quick actions)
    const clicksThisMonth = await prisma.clicks.count({
      where: {
        affiliateId,
        timestamp: { gte: monthStart }
      }
    })

    // Clicks last month (for comparison)
    const clicksLastMonth = await prisma.clicks.count({
      where: {
        affiliateId,
        timestamp: {
          gte: lastMonthStart,
          lte: lastMonthEnd
        }
      }
    })

    // Total installs in selected range
    const totalInstalls = await prisma.conversions.count({
      where: {
        affiliateId,
        type: 'install',
        timestamp: { gte: rangeStart }
      }
    })

    // Installs in comparison period
    const installsCompare = await prisma.conversions.count({
      where: {
        affiliateId,
        type: 'install',
        timestamp: {
          gte: compareStart,
          lt: compareEnd
        }
      }
    })

    // Installs this month (for quick actions)
    const installsThisMonth = await prisma.conversions.count({
      where: {
        affiliateId,
        type: 'install',
        timestamp: { gte: monthStart }
      }
    })

    // Installs last month
    const installsLastMonth = await prisma.conversions.count({
      where: {
        affiliateId,
        type: 'install',
        timestamp: {
          gte: lastMonthStart,
          lte: lastMonthEnd
        }
      }
    })

    // Total active plans in selected range
    const totalActivePlans = await prisma.conversions.count({
      where: {
        affiliateId,
        type: 'active_plan',
        timestamp: { gte: rangeStart }
      }
    })

    // Active plans in comparison period
    const activePlansCompare = await prisma.conversions.count({
      where: {
        affiliateId,
        type: 'active_plan',
        timestamp: {
          gte: compareStart,
          lt: compareEnd
        }
      }
    })

    // Active plans this month (for quick actions)
    const activePlansThisMonth = await prisma.conversions.count({
      where: {
        affiliateId,
        type: 'active_plan',
        timestamp: { gte: monthStart }
      }
    })

    // Active plans last month
    const activePlansLastMonth = await prisma.conversions.count({
      where: {
        affiliateId,
        type: 'active_plan',
        timestamp: {
          gte: lastMonthStart,
          lte: lastMonthEnd
        }
      }
    })

    // Total revenue and commissions in selected range
    const revenueData = await prisma.conversions.aggregate({
      where: {
        affiliateId,
        type: 'active_plan',
        timestamp: { gte: rangeStart }
      },
      _sum: {
        revenue: true,
        commission: true
      }
    })

    // Revenue in comparison period
    const revenueCompare = await prisma.conversions.aggregate({
      where: {
        affiliateId,
        type: 'active_plan',
        timestamp: {
          gte: compareStart,
          lt: compareEnd
        }
      },
      _sum: {
        revenue: true,
        commission: true
      }
    })

    // Revenue this month (for quick actions)
    const revenueThisMonth = await prisma.conversions.aggregate({
      where: {
        affiliateId,
        type: 'active_plan',
        timestamp: { gte: monthStart }
      },
      _sum: {
        revenue: true,
        commission: true
      }
    })

    // Revenue last month
    const revenueLastMonth = await prisma.conversions.aggregate({
      where: {
        affiliateId,
        type: 'active_plan',
        timestamp: {
          gte: lastMonthStart,
          lte: lastMonthEnd
        }
      },
      _sum: {
        revenue: true,
        commission: true
      }
    })

    // Clicks today, this week
    const clicksToday = await prisma.clicks.count({
      where: {
        affiliateId,
        timestamp: { gte: todayStart }
      }
    })

    const clicksThisWeek = await prisma.clicks.count({
      where: {
        affiliateId,
        timestamp: { gte: weekStart }
      }
    })

    // Calculate conversion rates
    const installConversionRate = totalClicks > 0 ? (totalInstalls / totalClicks) * 100 : 0
    const activePlanConversionRate = totalClicks > 0 ? (totalActivePlans / totalClicks) * 100 : 0

    // Calculate total withdrawn amounts
    const withdrawnStats = await prisma.withdrawal_requests.aggregate({
      where: {
        affiliateId,
        status: {
          in: ['completed', 'processing']
        }
      },
      _sum: {
        amount: true
      }
    })

    const totalWithdrawn = withdrawnStats._sum.amount || 0
    const totalCommission = revenueData._sum.commission || 0
    const availableBalance = totalCommission - totalWithdrawn

    // Calculate percentage changes
    const calculateChange = (current: number, previous: number) => {
      if (previous === 0) return current > 0 ? 100 : 0
      return ((current - previous) / previous) * 100
    }

    return NextResponse.json({
      success: true,
      stats: {
        // Main metrics
        totalVisitors: totalClicks,
        uniqueVisitors: uniqueVisitors.length,
        totalInstalls,
        totalActivePlans,
        totalRevenue: revenueData._sum.revenue || 0,
        totalCommission,
        totalWithdrawn,
        availableBalance,

        // Conversion rates
        installConversionRate: Math.round(installConversionRate * 100) / 100,
        activePlanConversionRate: Math.round(activePlanConversionRate * 100) / 100,

        // Time-based metrics
        clicksToday,
        clicksThisWeek,
        clicksThisMonth,
        installsThisMonth,
        activePlansThisMonth,
        revenueThisMonth: revenueThisMonth._sum.revenue || 0,
        commissionThisMonth: revenueThisMonth._sum.commission || 0,

        // Changes (current period vs previous period)
        clicksChange: calculateChange(totalClicks, clicksCompare),
        installsChange: calculateChange(totalInstalls, installsCompare),
        activePlansChange: calculateChange(totalActivePlans, activePlansCompare),
        revenueChange: calculateChange(
          revenueData._sum.revenue || 0,
          revenueCompare._sum.revenue || 0
        ),
        commissionChange: calculateChange(
          revenueData._sum.commission || 0,
          revenueCompare._sum.commission || 0
        )
      }
    })

  } catch (error) {
    console.error('Stats API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

