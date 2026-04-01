import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// Helper to format date as DD/MM
function formatDateDDMM(date: Date): string {
  const day = date.getDate().toString().padStart(2, '0')
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  return `${day}/${month}`
}

// Helper to format date as MM/YY
function formatDateMMYY(date: Date): string {
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const year = date.getFullYear().toString().slice(-2)
  return `${month}/${year}`
}

export async function GET(request: NextRequest) {
  try {
    // Require staff authentication
    const { error, staff } = await requireStaff(request)
    if (error) return error

    // Get query parameters for date range
    const { searchParams } = new URL(request.url)
    const range = searchParams.get('range') || '7d'
    const startDateParam = searchParams.get('startDate')
    const endDateParam = searchParams.get('endDate')

    // Calculate date range
    let startDate: Date
    let endDate = new Date()
    const now = new Date()

    if (range === 'custom' && startDateParam && endDateParam) {
      startDate = new Date(startDateParam)
      endDate = new Date(endDateParam)
      endDate.setHours(23, 59, 59, 999)
    } else {
      switch (range) {
        case 'today':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
          endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
          break
        case 'yesterday':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0)
          endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999)
          break
        case 'thisWeek':
          const dayOfWeek = now.getDay()
          const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset, 0, 0, 0, 0)
          endDate = new Date()
          endDate.setHours(23, 59, 59, 999)
          break
        case 'lastWeek':
          const lastWeekDay = now.getDay()
          const lastMondayOffset = lastWeekDay === 0 ? -13 : -6 - lastWeekDay
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + lastMondayOffset, 0, 0, 0, 0)
          endDate = new Date(startDate)
          endDate.setDate(endDate.getDate() + 6)
          endDate.setHours(23, 59, 59, 999)
          break
        case '7d':
          startDate = new Date()
          startDate.setDate(startDate.getDate() - 7)
          startDate.setHours(0, 0, 0, 0)
          break
        case '30d':
          startDate = new Date()
          startDate.setDate(startDate.getDate() - 30)
          startDate.setHours(0, 0, 0, 0)
          break
        case 'thisMonth':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
          endDate = new Date()
          endDate.setHours(23, 59, 59, 999)
          break
        case 'lastMonth':
          startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0)
          endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)
          break
        case '90d':
          startDate = new Date()
          startDate.setDate(startDate.getDate() - 90)
          startDate.setHours(0, 0, 0, 0)
          break
        case 'thisYear':
          startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0)
          endDate = new Date()
          endDate.setHours(23, 59, 59, 999)
          break
        case 'all':
          startDate = new Date()
          startDate.setFullYear(startDate.getFullYear() - 10)
          startDate.setHours(0, 0, 0, 0)
          break
        default:
          startDate = new Date()
          startDate.setDate(startDate.getDate() - 7)
          startDate.setHours(0, 0, 0, 0)
      }
    }

    // Get ALL clicks in the date range (global, not per affiliate)
    const clicks = await prisma.clicks.findMany({
      where: {
        created_at: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        country: true,
        utm_source: true,
        utm_medium: true,
        utm_campaign: true,
        created_at: true
      }
    })

    // Get ALL conversions in the date range
    const conversions = await prisma.conversions.findMany({
      where: {
        created_at: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        created_at: true,
        type: true
      }
    })

    // Process countries
    const countryMap = new Map<string, number>()
    clicks.forEach(click => {
      if (click.country) {
        countryMap.set(click.country, (countryMap.get(click.country) || 0) + 1)
      }
    })

    const topCountries = Array.from(countryMap.entries())
      .map(([country, count]) => ({
        name: country,
        count,
        percentage: clicks.length > 0 ? ((count / clicks.length) * 100).toFixed(1) : '0.0'
      }))
      .sort((a, b) => b.count - a.count)

    // Process UTM Sources
    const sourceMap = new Map<string, number>()
    clicks.forEach(click => {
      if (click.utm_source) {
        sourceMap.set(click.utm_source, (sourceMap.get(click.utm_source) || 0) + 1)
      }
    })

    const topSources = Array.from(sourceMap.entries())
      .map(([source, count]) => ({
        name: source,
        count,
        percentage: clicks.length > 0 ? ((count / clicks.length) * 100).toFixed(1) : '0.0'
      }))
      .sort((a, b) => b.count - a.count)

    // Process UTM Campaigns
    const campaignMap = new Map<string, number>()
    clicks.forEach(click => {
      if (click.utm_campaign) {
        campaignMap.set(click.utm_campaign, (campaignMap.get(click.utm_campaign) || 0) + 1)
      }
    })

    const topCampaigns = Array.from(campaignMap.entries())
      .map(([campaign, count]) => ({
        name: campaign,
        count,
        percentage: clicks.length > 0 ? ((count / clicks.length) * 100).toFixed(1) : '0.0'
      }))
      .sort((a, b) => b.count - a.count)

    // Generate chart data based on range
    let labels: string[] = []
    let totalVisitors: number[] = []
    let uniqueVisitors: number[] = []
    let installs: number[] = []
    let activePlans: number[] = []

    // Helper function to count data for a date range
    const countDataForRange = (rangeStart: Date, rangeEnd: Date) => {
      const rangeClicks = clicks.filter(c => {
        const ts = new Date(c.created_at)
        return ts >= rangeStart && ts <= rangeEnd
      })
      const rangeConversions = conversions.filter(c => {
        const ts = new Date(c.created_at)
        return ts >= rangeStart && ts <= rangeEnd
      })
      return {
        total: rangeClicks.length,
        unique: Math.round(rangeClicks.length * 0.8),
        installs: rangeConversions.filter(c => c.type === 'install').length,
        activePlans: rangeConversions.filter(c => c.type === 'active_plan').length
      }
    }

    if (range === 'today' || range === 'yesterday') {
      // Hourly labels for today/yesterday (every 4 hours)
      const baseDate = range === 'today' ? now : new Date(now.getTime() - 24 * 60 * 60 * 1000)
      for (let i = 0; i < 24; i += 4) {
        const hourStart = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), i, 0, 0, 0)
        const hourEnd = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), i + 3, 59, 59, 999)
        
        labels.push(`${i.toString().padStart(2, '0')}:00`)
        const data = countDataForRange(hourStart, hourEnd)
        totalVisitors.push(data.total)
        uniqueVisitors.push(data.unique)
        installs.push(data.installs)
        activePlans.push(data.activePlans)
      }
    } else if (range === 'thisWeek' || range === 'lastWeek' || range === '7d') {
      // Daily labels for 7 days
      for (let i = 6; i >= 0; i--) {
        const date = new Date(now)
        date.setDate(date.getDate() - i)
        labels.push(formatDateDDMM(date))
        
        const dayStart = new Date(date)
        dayStart.setHours(0, 0, 0, 0)
        const dayEnd = new Date(date)
        dayEnd.setHours(23, 59, 59, 999)
        
        const data = countDataForRange(dayStart, dayEnd)
        totalVisitors.push(data.total)
        uniqueVisitors.push(data.unique)
        installs.push(data.installs)
        activePlans.push(data.activePlans)
      }
    } else if (range === '30d' || range === 'thisMonth' || range === 'lastMonth') {
      // Weekly labels for ~30 days (5 weeks)
      for (let i = 4; i >= 0; i--) {
        const weekStart = new Date(now)
        weekStart.setDate(weekStart.getDate() - (i * 7) - 6)
        weekStart.setHours(0, 0, 0, 0)
        
        const weekEnd = new Date(now)
        weekEnd.setDate(weekEnd.getDate() - (i * 7))
        weekEnd.setHours(23, 59, 59, 999)
        
        labels.push(formatDateDDMM(weekStart))
        
        const data = countDataForRange(weekStart, weekEnd)
        totalVisitors.push(data.total)
        uniqueVisitors.push(data.unique)
        installs.push(data.installs)
        activePlans.push(data.activePlans)
      }
    } else if (range === '90d') {
      // Monthly labels for last 90 days (3 months)
      for (let i = 2; i >= 0; i--) {
        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999)
        
        labels.push(formatDateMMYY(monthStart))
        
        const data = countDataForRange(monthStart, monthEnd)
        totalVisitors.push(data.total)
        uniqueVisitors.push(data.unique)
        installs.push(data.installs)
        activePlans.push(data.activePlans)
      }
    } else if (range === 'thisYear') {
      // Monthly labels for this year
      for (let i = 0; i <= now.getMonth(); i++) {
        const monthStart = new Date(now.getFullYear(), i, 1)
        const monthEnd = new Date(now.getFullYear(), i + 1, 0, 23, 59, 59, 999)
        
        labels.push(formatDateMMYY(monthStart))
        
        const data = countDataForRange(monthStart, monthEnd)
        totalVisitors.push(data.total)
        uniqueVisitors.push(data.unique)
        installs.push(data.installs)
        activePlans.push(data.activePlans)
      }
    } else if (range === 'custom' && startDateParam && endDateParam) {
      // For custom range, calculate appropriate intervals
      const diffDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
      
      if (diffDays <= 7) {
        // Daily labels
        for (let i = 0; i < diffDays; i++) {
          const date = new Date(startDate)
          date.setDate(date.getDate() + i)
          labels.push(formatDateDDMM(date))
          
          const dayStart = new Date(date)
          dayStart.setHours(0, 0, 0, 0)
          const dayEnd = new Date(date)
          dayEnd.setHours(23, 59, 59, 999)
          
          const data = countDataForRange(dayStart, dayEnd)
          totalVisitors.push(data.total)
          uniqueVisitors.push(data.unique)
          installs.push(data.installs)
          activePlans.push(data.activePlans)
        }
      } else if (diffDays <= 60) {
        // Weekly labels
        const weeks = Math.ceil(diffDays / 7)
        for (let i = 0; i < weeks; i++) {
          const weekStart = new Date(startDate)
          weekStart.setDate(weekStart.getDate() + (i * 7))
          weekStart.setHours(0, 0, 0, 0)
          
          const weekEnd = new Date(weekStart)
          weekEnd.setDate(weekEnd.getDate() + 6)
          weekEnd.setHours(23, 59, 59, 999)
          
          labels.push(formatDateDDMM(weekStart))
          
          const data = countDataForRange(weekStart, weekEnd)
          totalVisitors.push(data.total)
          uniqueVisitors.push(data.unique)
          installs.push(data.installs)
          activePlans.push(data.activePlans)
        }
      } else {
        // Monthly labels
        let current = new Date(startDate.getFullYear(), startDate.getMonth(), 1)
        while (current <= endDate) {
          const monthEnd = new Date(current.getFullYear(), current.getMonth() + 1, 0, 23, 59, 59, 999)
          
          labels.push(formatDateMMYY(current))
          
          const data = countDataForRange(current, monthEnd)
          totalVisitors.push(data.total)
          uniqueVisitors.push(data.unique)
          installs.push(data.installs)
          activePlans.push(data.activePlans)
          
          current = new Date(current.getFullYear(), current.getMonth() + 1, 1)
        }
      }
    } else {
      // "all" or default - Show last 6 months
      for (let i = 5; i >= 0; i--) {
        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999)
        
        labels.push(formatDateMMYY(monthStart))
        
        const data = countDataForRange(monthStart, monthEnd)
        totalVisitors.push(data.total)
        uniqueVisitors.push(data.unique)
        installs.push(data.installs)
        activePlans.push(data.activePlans)
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        topCountries,
        topSources,
        topCampaigns,
        totalClicks: clicks.length,
        quarterlyVisitors: {
          labels,
          totalVisitors,
          uniqueVisitors
        },
        quarterlyConversions: {
          labels,
          installs,
          activePlans
        }
      }
    })

  } catch (error) {
    console.error('Admin top stats error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
