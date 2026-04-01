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

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const country = searchParams.get('country')
    const utmSource = searchParams.get('utm_source')
    const startDate = searchParams.get('start_date')
    const endDate = searchParams.get('end_date')

    // Build where clause
    const where: any = { affiliateId }

    if (country) {
      where.country = country
    }

    if (utmSource) {
      where.utmSource = utmSource
    }

    if (startDate || endDate) {
      where.timestamp = {}
      if (startDate) {
        where.timestamp.gte = new Date(startDate)
      }
      if (endDate) {
        where.timestamp.lte = new Date(endDate)
      }
    }

    // Calculate pagination
    const skip = (page - 1) * limit
    const take = Math.min(limit, 100) // Max 100 per page

    // Fetch clicks with pagination
    const [clicks, totalCount] = await Promise.all([
      prisma.clicks.findMany({
        where,
        orderBy: {
          timestamp: 'desc'
        },
        skip,
        take,
        select: {
          id: true,
          clickId: true,
          utmSource: true,
          utmMedium: true,
          utmCampaign: true,
          utmTerm: true,
          utmContent: true,
          country: true,
          region: true,
          city: true,
          ipAddress: true,
          userAgent: true,
          referrerUrl: true,
          landingUrl: true,
          timestamp: true
        }
      }),
      prisma.clicks.count({ where })
    ])

    // Calculate total pages
    const totalPages = Math.ceil(totalCount / limit)

    // Get UTM source breakdown for filters
    const utmSourceBreakdown = await prisma.clicks.groupBy({
      by: ['utmSource'],
      where: { affiliateId, utmSource: { not: null } },
      _count: true
    })

    // Get country breakdown for filters
    const countryBreakdown = await prisma.clicks.groupBy({
      by: ['country'],
      where: { affiliateId, country: { not: null } },
      _count: true
    })

    return NextResponse.json({
      success: true,
      clicks,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasMore: page < totalPages
      },
      filters: {
        utmSources: utmSourceBreakdown.map(item => ({
          source: item.utmSource,
          count: item._count
        })),
        countries: countryBreakdown.map(item => ({
          country: item.country,
          count: item._count
        }))
      }
    })

  } catch (error) {
    console.error('Clicks API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


