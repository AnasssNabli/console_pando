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

    // Get query parameters for date range
    const { searchParams } = new URL(request.url)
    const range = searchParams.get('range') || '7d'
    const startDateParam = searchParams.get('startDate')
    const endDateParam = searchParams.get('endDate')

    // Calculate date range
    let startDate: Date
    let endDate = new Date()

    if (range === 'custom' && startDateParam && endDateParam) {
      startDate = new Date(startDateParam)
      endDate = new Date(endDateParam)
      endDate.setHours(23, 59, 59, 999)
    } else {
      const days = range === '30d' ? 30 : range === '90d' ? 90 : 7
      startDate = new Date()
      startDate.setDate(startDate.getDate() - days)
      startDate.setHours(0, 0, 0, 0)
    }

    // Get all clicks for the affiliate in the date range
    const clicks = await prisma.clicks.findMany({
      where: {
        affiliateId: auth.affiliate.id,
        timestamp: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        country: true,
        utmSource: true,
        utmMedium: true,
        utmCampaign: true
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
      .slice(0, 5)

    // Process UTM Sources
    const sourceMap = new Map<string, number>()
    clicks.forEach(click => {
      if (click.utmSource) {
        sourceMap.set(click.utmSource, (sourceMap.get(click.utmSource) || 0) + 1)
      }
    })

    const topSources = Array.from(sourceMap.entries())
      .map(([source, count]) => ({
        name: source,
        count,
        percentage: clicks.length > 0 ? ((count / clicks.length) * 100).toFixed(1) : '0.0'
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    // Process UTM Campaigns
    const campaignMap = new Map<string, number>()
    clicks.forEach(click => {
      if (click.utmCampaign) {
        campaignMap.set(click.utmCampaign, (campaignMap.get(click.utmCampaign) || 0) + 1)
      }
    })

    const topCampaigns = Array.from(campaignMap.entries())
      .map(([campaign, count]) => ({
        name: campaign,
        count,
        percentage: clicks.length > 0 ? ((count / clicks.length) * 100).toFixed(1) : '0.0'
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    return NextResponse.json({
      success: true,
      data: {
        topCountries,
        topSources,
        topCampaigns,
        totalClicks: clicks.length
      }
    })

  } catch (error) {
    console.error('Top stats error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


