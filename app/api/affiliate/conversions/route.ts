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
    console.log('🔍 Fetching conversions for affiliate:', affiliateId)

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const type = searchParams.get('type') // 'install' or 'active_plan'
    const startDate = searchParams.get('start_date')
    const endDate = searchParams.get('end_date')

    // Build where clause
    const where: any = { affiliateId }

    if (type && (type === 'install' || type === 'active_plan')) {
      where.type = type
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
    const take = Math.min(limit, 100)

    // Fetch conversions with associated click data
    const [conversions, totalCount] = await Promise.all([
      prisma.conversions.findMany({
        where,
        orderBy: {
          timestamp: 'desc'
        },
        skip,
        take,
        select: {
          id: true,
          type: true,
          planName: true,
          planPrice: true,
          revenue: true,
          commission: true,
          userEmail: true,
          timestamp: true,
          clickId: true,
          click: {
            select: {
              utmSource: true,
              utmMedium: true,
              utmCampaign: true,
              country: true,
              referrerUrl: true
            }
          }
        }
      }),
      prisma.conversions.count({ where })
    ])

    const totalPages = Math.ceil(totalCount / limit)
    
    console.log('✅ Found conversions:', totalCount, 'Returning:', conversions.length)

    return NextResponse.json({
      success: true,
      conversions,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasMore: page < totalPages
      }
    })

  } catch (error) {
    console.error('Conversions API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

